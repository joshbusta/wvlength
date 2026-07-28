"use client";

import { useEffect, useState } from "react";

export function MeProbe() {
  const [data, setData] = useState<string>("Loading /api/me…");

  useEffect(() => {
    fetch("/api/me")
      .then(async (res) => {
        const json = await res.json();
        setData(`${res.status}: ${JSON.stringify(json, null, 2)}`);
      })
      .catch((err) => setData(String(err)));
  }, []);

  return <pre>{data}</pre>;
}