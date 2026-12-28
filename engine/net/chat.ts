// Opt-in, read-only broadcaster chat. No messages or access tokens are stored.
const gateway = 'wss://eventsub.wss.twitch.tv/ws';
export class Channel {
  socket?: WebSocket;
  status = 'Offline';
  onMessage: (user: string, text: string) => void = () => {};
  onChange: () => void = () => {};
  private timeout = 0;
  private interval = 0;
  private cancel?: () => void;
  private epoch = 0;
  private retiring = new Set<WebSocket>();
  private tell(s: string) {
    this.status = s;
    this.onChange();
  }
  get callback() {
    return new URL(import.meta.env.BASE_URL + 'twitch.html', location.origin).href;
  }
  authorize(client: string) {
    if (!/^[a-zA-Z0-9]{12,64}$/.test(client)) throw Error('Enter your public Twitch app client ID.');
    this.disconnect();
    const serial = this.epoch;
    const state = crypto.randomUUID();
    const auth = new URL('https://id.twitch.tv/oauth2/authorize');
    auth.search = new URLSearchParams({
      client_id: client,
      scope: 'user:read:chat',
      redirect_uri: this.callback,
      state,
      response_type: 'token',
    }).toString();
    const channel = new BroadcastChannel('uprift-link-' + state);
    const popup = window.open(auth, 'uprift-twitch-auth', 'popup,width=510,height=720');
    if (!popup) {
      channel.close();
      throw Error('Allow a popup to connect your Twitch account.');
    }
    this.tell('Waiting for permission');
    const end = window.setTimeout(() => this.disconnect(), 120000);
    const clear = () => {
      channel.close();
      clearTimeout(end);
      if (!popup.closed) popup.close();
      this.cancel = undefined;
    };
    this.cancel = clear;
    channel.onmessage = event => {
      if (serial !== this.epoch || event.data?.state !== state) return;
      clear();
      if (!event.data.token) {
        this.disconnect();
        return;
      }
      this.link(client, event.data.token, serial).catch(() => {
        // A cancelled grant can finish validating after the next login.
        if (serial === this.epoch) this.disconnect('Twitch could not verify the account.');
      });
    };
  }
  private async link(client: string, token: string, serial: number) {
    const validate = async () => {
      const check = await fetch('https://id.twitch.tv/oauth2/validate', {
        headers: { Authorization: 'OAuth ' + token },
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(20000),
      });
      if (!check.ok) throw Error('Expired');
      const info = await check.json();
      if (!info.user_id || info.client_id !== client || !info.scopes?.includes('user:read:chat'))
        throw Error('Invalid permission');
      return info.user_id as string;
    };
    const owner = await validate();
    if (this.epoch !== serial) return;
    this.interval = window.setInterval(() => {
      void validate().catch(() => {
        if (this.epoch === serial) this.disconnect('Chat session expired');
      });
    }, 3500000);
    const connect = (url: string, replacing?: WebSocket) => {
      const target = new URL(url);
      if (target.protocol !== 'wss:' || !target.hostname.endsWith('.twitch.tv'))
        throw Error('Invalid Twitch host');
      const socket = new WebSocket(target);
      if (replacing) this.retiring.add(replacing);
      this.socket = socket;
      const reset = (seconds = 30) => {
        clearTimeout(this.timeout);
        this.timeout = window.setTimeout(() => this.disconnect('Chat timed out'), seconds * 1000);
      };
      reset();
      socket.onclose = () => {
        this.retiring.delete(socket);
        if (this.socket === socket) this.disconnect('Chat closed');
      };
      socket.onmessage = async event => {
        if (this.epoch !== serial || socket !== this.socket) return;
        try {
          const { metadata, payload } = JSON.parse(event.data);
          reset();
          switch (metadata.message_type) {
            case 'session_welcome': {
              if (replacing) {
                replacing.close();
                return;
              }
              const res = await fetch('https://api.twitch.tv/helix/eventsub/subscriptions', {
                method: 'POST',
                signal: AbortSignal.timeout(20000),
                headers: {
                  'Client-Id': client,
                  Authorization: 'Bearer ' + token,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  type: 'channel.chat.message',
                  version: '1',
                  condition: { broadcaster_user_id: owner, user_id: owner },
                  transport: { method: 'websocket', session_id: payload.session.id },
                }),
              });
              if (serial !== this.epoch || this.socket !== socket) return;
              if (!res.ok) throw Error('Subscription failed');
              this.tell('Chat connected');
              return;
            }
            case 'session_reconnect':
              connect(payload.session.reconnect_url, socket);
              return;
            case 'revocation':
              this.disconnect('Access revoked');
              return;
            case 'notification': {
              const msg = payload.event;
              if (
                payload.subscription?.type === 'channel.chat.message' &&
                msg?.broadcaster_user_id === owner &&
                msg.chatter_user_id &&
                typeof msg.message?.text === 'string'
              )
                this.onMessage(msg.chatter_user_id, msg.message.text);
            }
          }
        } catch {
          if (serial === this.epoch && this.socket === socket)
            this.disconnect('Could not subscribe to Twitch chat');
        }
      };
    };
    connect(gateway);
  }
  disconnect(why = 'Offline') {
    ++this.epoch;
    this.cancel?.();
    clearTimeout(this.timeout);
    clearInterval(this.interval);
    const old = this.socket;
    this.socket = undefined;
    old?.close();
    for (const channel of this.retiring) channel.close();
    this.retiring.clear();
    this.tell(why);
  }
}
