import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

export const useAdminRole = () => {
  const { user } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setIsAdmin(false);
      setLoading(false);
      return;
    }

    const u = user as { isAdmin?: boolean };
    if (typeof u.isAdmin === "boolean") {
      setIsAdmin(u.isAdmin);
      setLoading(false);
      return;
    }

    setIsAdmin(false);
    setLoading(false);
  }, [user]);

  return { isAdmin, loading };
};
