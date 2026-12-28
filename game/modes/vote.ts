export const choices = ['sun', 'dusk', 'ribbon', 'rain', 'bridge'] as const;
export type Choice = (typeof choices)[number];
export class Poll {
  enabled = new Set<Choice>(['sun', 'dusk', 'ribbon']);
  private ballots = new Map<string, Choice>();
  private until = -1;
  private expires = -1;
  winner?: Choice;
  active = false;
  start(now: number) {
    this.ballots.clear();
    this.until = now + 30;
    this.active = true;
    this.winner = undefined;
  }
  submit(who: string, body: string) {
    const cmd = body.trim().toLowerCase();
    const key = choices.find(k => cmd === '!' + k);
    if (!this.active || !key || !this.enabled.has(key) || !who) return;
    this.ballots.set(who, key);
  }
  tally() {
    const result: Partial<Record<Choice, number>> = {};
    for (const item of choices) if (this.enabled.has(item)) result[item] = 0;
    for (const k of this.ballots.values()) if (this.enabled.has(k)) result[k] = (result[k] ?? 0) + 1;
    return result;
  }
  tick(now: number) {
    if (!this.active && this.winner && now >= this.expires) {
      this.winner = undefined;
      return 'expired';
    }
    if (!this.active || now < this.until) return;
    const counts = this.tally(),
      list = choices.filter(k => this.enabled.has(k)).sort((a, b) => counts[b]! - counts[a]!);
    this.winner = counts[list[0]] ? list[0] : undefined;
    this.ballots.clear();
    this.active = false;
    this.expires = now + 35;
    return this.winner ?? 'empty';
  }
  cancel() {
    this.active = false;
    this.ballots.clear();
    this.winner = undefined;
  }
  readout(now: number) {
    if (!this.active)
      return this.winner
        ? 'Chat chose ' + this.winner + ' · ' + Math.max(0, Math.ceil(this.expires - now)) + ' s'
        : '';
    return (
      'Vote ' +
      Math.max(0, Math.ceil(this.until - now)) +
      's   ' +
      Object.entries(this.tally())
        .map(([k, v]) => '!' + k + ' ' + v)
        .join('   ')
    );
  }
}
