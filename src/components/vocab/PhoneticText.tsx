import React from 'react';

export default function PhoneticText({ kind, value, className }: {
  kind: 'uk' | 'us';
  value: string;
  className?: string;
}) {
  const label = kind === 'uk' ? '英式音标：' : '美式音标：';
  return (
    <span className={className}>
      <span className="sr-only">{label}{value}</span>
      <span aria-hidden="true">{kind === 'uk' ? '英' : '美'} /{value}/</span>
    </span>
  );
}
