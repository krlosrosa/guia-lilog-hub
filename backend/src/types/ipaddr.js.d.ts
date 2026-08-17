declare module 'ipaddr.js' {
  interface IP {
    range(): string;
    toString(): string;
  }

  export function process(ip: string): IP;
  export function isValid(ip: string): boolean;
}
