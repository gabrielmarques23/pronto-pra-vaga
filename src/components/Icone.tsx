type Nome = 'spark' | 'edit' | 'document' | 'arrow' | 'person' | 'briefcase' | 'education' | 'target' | 'check' | 'lock';
const caminhos: Record<Nome, string> = {
  spark: 'm12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z',
  edit: 'm15 5 4 4M4 20l4-1 12-12a2.8 2.8 0 0 0-4-4L4 15v5Z',
  document: 'M14 3H5v18h14V8l-5-5Zm0 0v6h5M8 13h8M8 17h5',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-3a8 6 0 0 1 16 0v3',
  briefcase: 'M8 7V4h8v3M3 8h18v12H3V8Zm0 5a22 22 0 0 0 18 0M10 13v3h4v-3',
  education: 'm2 9 10-6 10 6-10 6L2 9Zm4 3v6l6 3 6-3v-6m4-3v8',
  target: 'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 9-9m-5 0h5v5',
  check: 'm5 12 4 4L19 6',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5V10Zm7 4v3'
};
export default function Icone({ nome }: { nome: Nome }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={caminhos[nome]} /></svg>;
}
