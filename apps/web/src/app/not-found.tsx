import Link from 'next/link';

export default function NotFound() {
  return <section className="box empty"><h1>Página não encontrada</h1>
    <Link className="link" href="/">Voltar para a fila</Link>
  </section>;
}
