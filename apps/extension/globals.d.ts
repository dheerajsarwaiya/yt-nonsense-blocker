// Vite `?inline` CSS imports return the processed stylesheet as a string, which
// we inject via a <style> element (more reliable than a linked stylesheet in an
// MV3 extension popup).
declare module "*.css?inline" {
  const content: string;
  export default content;
}
