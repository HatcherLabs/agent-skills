import { readFileSync, statSync } from 'node:fs';
import { parseArgs } from 'node:util';

export function check(ok, message = 'Invalid input. Check the example and field types.') {
  if (!ok) throw new Error(message);
}

export function read(file) {
  try {
    const stat = statSync(file);
    check(stat.isFile() && stat.size <= 8_388_608);
    return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('Expected a readable UTF-8 JSON file up to 8 MiB.');
  }
}

export function cli(flags, fn) {
  let options;
  try {
    const schema = Object.fromEntries(flags.split(' ').map(key => [
      key, {type: key === 'live' ? 'boolean' : 'string', multiple: true}
    ]));
    const {values} = parseArgs({options: schema});
    options = Object.fromEntries(Object.entries(values).map(([name, list]) => {
      check(list.length === 1 && list[0]);
      return [name, list[0]];
    }));
  } catch {
    console.error('Use each supported flag once. See SKILL.md for examples.');
    process.exitCode = 2;
    return;
  }
  try {
    console.log(JSON.stringify(fn(options), null, 2));
  } catch (error) {
    console.error(error.code ? 'Local operation failed (' + error.code + '). Check paths and permissions.' : error.message);
    process.exitCode = 2;
  }
}
