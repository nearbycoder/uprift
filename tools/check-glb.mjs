import validator from 'gltf-validator';

export async function validateGLB(name, bytes) {
  const { issues } = await validator.validateBytes(new Uint8Array(bytes), { format: 'glb', maxIssues: 200 });
  const invalid = issues.messages.filter(
    m => m.severity < 2 || m.code === 'ACCESSOR_INDEX_TRIANGLE_DEGENERATE' || m.code === 'UNUSED_OBJECT',
  );
  if (invalid.length || issues.numErrors || issues.numWarnings)
    throw Error(name + ' failed glTF validation\n' + JSON.stringify(invalid.slice(0, 7), null, 2));
}
