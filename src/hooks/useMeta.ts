import { useContext } from "react";
import { MetaContext } from "@/contexts/MetaContext";

export const useMeta = () => {
  const ctx = useContext(MetaContext);
  if (!ctx) throw new Error("useMeta must be used within MetaProvider");
  return ctx;
};
