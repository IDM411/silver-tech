declare module '*.yaml' {
  const value: unknown;
  export default value;
}
declare module '*?raw' {
  const text: string;
  export default text;
}
