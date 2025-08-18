This folder holds hardcoded/static images served from Next.js `public`.

- Place files here and reference them by path starting at `/images/...`.
- Example usage in a component:

```tsx
import Image from "next/image";

export default function Cover() {
  return <Image src="/images/cover.jpg" alt="Cover" width={512} height={512} />;
}
``` 