import * as ipaddr from 'ipaddr.js';

export function isPublicUnicastIp(address: string): boolean {
  try {
    return ipaddr.process(address).range() === 'unicast';
  } catch {
    return false;
  }
}
