"use client";

import { useEffect } from "react";

import { useStack } from "@/stores/stack";

/** Applies a `?add=` query parameter once the persisted stack has rehydrated, without re-rendering CheckExperience. */
export function ApplyInitialAdd({ name }: { name?: string }) {
  useEffect(() => {
    if (!name) return;
    void Promise.resolve(useStack.persist.rehydrate()).then(() => {
      useStack.getState().add(name);
    });
  }, [name]);
  return null;
}
