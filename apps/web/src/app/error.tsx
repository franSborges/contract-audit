'use client';

import { Problem } from '../components/common';

export default function PageError({ reset }: { reset: () => void }) {
  return <Problem text="Não foi possível exibir esta página." retry={reset} />;
}
