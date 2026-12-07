'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/** 렌더되면 다른 경로로 바꿔 이동한다 (react-router의 <Navigate replace /> 대신) */
export default function Redirect({ to }: { to: string }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(to);
  }, [router, to]);
  return null;
}
