"use client";

export const Client = ({ users }: { users: Record<string, any>[] }) => {
  return (
    <div>
      client component: {JSON.stringify(users)}
    </div>
  );
};