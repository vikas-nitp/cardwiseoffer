import { useContext } from "react";
import { FeatureFlagContext } from "@/contexts/FeatureFlagContext";

export const useFeatureFlags = () => {
  const value = useContext(FeatureFlagContext);
  if (!value) throw new Error("useFeatureFlags must be used within FeatureFlagProvider");
  return value;
};
