"use client";

import { Printer } from "lucide-react";
import { Button } from "./ui/button";

export function PrintButton() {
  return <Button type="button" variant="outline" onClick={() => window.print()}><Printer size={17} />Print report</Button>;
}
