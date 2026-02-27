export const runtime = 'nodejs';

import { getPrisma } from '@/lib/db';

const Page = async () => {
  const prisma = getPrisma();
  const users = await prisma.user.findMany();

  return (
    <div style={{ padding: 20 }}>
      <h1>Users</h1>
      <pre>{JSON.stringify(users, null, 2)}</pre>
    </div>
  );
};

export default Page;