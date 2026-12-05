"use client";

import { Icon } from "@/components/icons";

export function PrintButton() {
  return (
    <button type="button" className="btn btn-outline" onClick={() => window.print()}>
      <Icon name="report" size={15} /> Print
    </button>
  );
}
