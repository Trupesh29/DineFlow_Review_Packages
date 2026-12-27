export function requiredProbeSetting(name) {
  const value = process.env[name];
  if (!value) throw new Error(name + ' is required for the focused audit probes');
  return value;
}
