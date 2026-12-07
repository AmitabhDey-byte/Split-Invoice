import React from 'react';
import { GitFork } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Brand() {
  return (
    <Link className="brand" to="/">
      <span className="brand-mark">
        <GitFork size={20} aria-hidden="true" />
      </span>
      SplitInvoice
    </Link>
  );
}
