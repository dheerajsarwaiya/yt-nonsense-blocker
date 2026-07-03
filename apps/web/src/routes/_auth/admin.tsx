import { Button } from "@07-YT-Nonsense-blocker-extension/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@07-YT-Nonsense-blocker-extension/ui/components/card";
import { Checkbox } from "@07-YT-Nonsense-blocker-extension/ui/components/checkbox";
import { Input } from "@07-YT-Nonsense-blocker-extension/ui/components/input";
import { Label } from "@07-YT-Nonsense-blocker-extension/ui/components/label";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/_auth/admin")({
  component: AdminPage,
});

const VOTER_ID_PATTERN = /^[0-9a-f]{64}$/i;

function AdminPage() {
  const whoami = useQuery(trpc.whoami.queryOptions());

  if (whoami.isLoading) {
    return <div className="p-4 text-muted-foreground">Loading…</div>;
  }
  if (!whoami.data?.isAdmin) {
    return (
      <div className="p-4">
        You don't have admin access. Ask an existing admin to promote you (or add
        your email to <code>ADMIN_EMAILS</code>).
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4">
      <div>
        <h1 className="text-2xl font-bold">Admin console</h1>
        <p className="text-sm text-muted-foreground">
          Manage trusted voters and app admins.
        </p>
      </div>
      <TrustedVotersCard />
      <UsersCard />
    </div>
  );
}

function TrustedVotersCard() {
  const queryClient = useQueryClient();
  const trustedVoters = useQuery(trpc.admin.listTrustedVoters.queryOptions());

  const setVoterFlags = useMutation(
    trpc.admin.setVoterFlags.mutationOptions({
      onSuccess: (data) => {
        queryClient.setQueryData(
          trpc.admin.listTrustedVoters.queryKey(),
          data,
        );
      },
    }),
  );

  const [voterId, setVoterId] = useState("");

  function grant(kind: "vip" | "veto") {
    const id = voterId.trim().toLowerCase();
    if (!VOTER_ID_PATTERN.test(id)) {
      toast.error("Enter a valid 64-character hex voter id.");
      return;
    }
    setVoterFlags.mutate(
      { voterId: id, isVip: kind === "vip", isVeto: kind === "veto" },
      { onSuccess: () => setVoterId(""), onError: (e) => toast.error(e.message) },
    );
  }

  const voters = trustedVoters.data ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Trusted voters</CardTitle>
        <CardDescription>
          VIP votes weigh 1000, Veto votes weigh 20000. Paste a voter id (from the
          extension's storage) to grant trust.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[240px] flex-1">
            <Label htmlFor="voterId">Voter id (64-char hex)</Label>
            <Input
              id="voterId"
              value={voterId}
              onChange={(e) => setVoterId(e.target.value)}
              placeholder="3f2a…"
              className="font-mono"
            />
          </div>
          <Button
            variant="outline"
            disabled={setVoterFlags.isPending}
            onClick={() => grant("vip")}
          >
            Grant VIP
          </Button>
          <Button
            disabled={setVoterFlags.isPending}
            onClick={() => grant("veto")}
          >
            Grant Veto
          </Button>
        </div>

        {voters.length === 0 ? (
          <p className="text-sm text-muted-foreground">No trusted voters yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="py-1 font-medium">Voter</th>
                <th className="py-1 font-medium">VIP</th>
                <th className="py-1 font-medium">Veto</th>
                <th className="py-1" />
              </tr>
            </thead>
            <tbody>
              {voters.map((voter) => (
                <tr key={voter.voterId} className="border-t">
                  <td
                    className="py-2 font-mono text-xs"
                    title={voter.voterId}
                  >
                    {voter.voterId.slice(0, 12)}…
                  </td>
                  <td className="py-2">
                    <Checkbox
                      checked={voter.isVip}
                      disabled={setVoterFlags.isPending}
                      onCheckedChange={(checked) =>
                        setVoterFlags.mutate({
                          voterId: voter.voterId,
                          isVip: checked === true,
                          isVeto: voter.isVeto,
                        })
                      }
                    />
                  </td>
                  <td className="py-2">
                    <Checkbox
                      checked={voter.isVeto}
                      disabled={setVoterFlags.isPending}
                      onCheckedChange={(checked) =>
                        setVoterFlags.mutate({
                          voterId: voter.voterId,
                          isVip: voter.isVip,
                          isVeto: checked === true,
                        })
                      }
                    />
                  </td>
                  <td className="py-2 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={setVoterFlags.isPending}
                      onClick={() =>
                        setVoterFlags.mutate({
                          voterId: voter.voterId,
                          isVip: false,
                          isVeto: false,
                        })
                      }
                    >
                      Revoke
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}

function UsersCard() {
  const queryClient = useQueryClient();
  const users = useQuery(trpc.admin.listUsers.queryOptions());

  const setUserRole = useMutation(
    trpc.admin.setUserRole.mutationOptions({
      onSuccess: (data) => {
        queryClient.setQueryData(trpc.admin.listUsers.queryKey(), data);
        toast.success("Role updated.");
      },
      onError: (e) => toast.error(e.message),
    }),
  );

  const rows = users.data ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Admins</CardTitle>
        <CardDescription>
          Promote or demote app users. Admins can manage trusted voters and other
          admins.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No users yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="py-1 font-medium">Name</th>
                <th className="py-1 font-medium">Email</th>
                <th className="py-1 font-medium">Role</th>
                <th className="py-1" />
              </tr>
            </thead>
            <tbody>
              {rows.map((user) => {
                const isAdmin = user.role === "admin";
                return (
                  <tr key={user.id} className="border-t">
                    <td className="py-2">{user.name}</td>
                    <td className="py-2">{user.email}</td>
                    <td className="py-2">{user.role}</td>
                    <td className="py-2 text-right">
                      <Button
                        variant={isAdmin ? "ghost" : "default"}
                        size="sm"
                        disabled={setUserRole.isPending}
                        onClick={() =>
                          setUserRole.mutate({
                            userId: user.id,
                            role: isAdmin ? "user" : "admin",
                          })
                        }
                      >
                        {isAdmin ? "Demote" : "Make admin"}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}
