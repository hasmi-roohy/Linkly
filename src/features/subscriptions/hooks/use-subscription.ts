// No billing - all users have full access
export const useSubscription = () => {
  return {
    data: { activeSubscriptions: [{ id: "free" }] },
    isLoading: false,
  };
};

export const useHasActiveSubscription = () => {
  return {
    hasActiveSubscription: true,
    subscription: { id: "free" },
    isLoading: false,
  };
};
