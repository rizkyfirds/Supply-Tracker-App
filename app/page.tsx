"use client";

import type React from "react";
import {
  ConnectModal,
  useCurrentAccount,
  useCurrentWallet,
  useDisconnectWallet,
  useIotaClient,
} from "@iota/dapp-kit";
import { useEffect, useState } from "react";
import {
  Package,
  MapPin,
  Weight,
  FileText,
  Plus,
  Truck,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useContract } from "@/hooks/useContract";

interface Supply {
  id: string;
  name: string;
  weight: number;
  desc: string;
  destination: string;
  createdAt: Date;
  updateState: string;
  status: string;
}

interface SupplyDetail {
  id: string;
  supplyId: string;
  updateState: string;
  status: string;
  timestamp: Date;
}

export function bytesToString(value: number[] | { bytes: string } | undefined): string {
  if (!value) return "";

  // vector<u8>
  if (Array.isArray(value)) {
    return new TextDecoder().decode(Uint8Array.from(value));
  }

  // { bytes: base64 }
  if (typeof value === "object" && "bytes" in value) {
    return new TextDecoder().decode(
      Uint8Array.from(atob(value.bytes), (c) => c.charCodeAt(0))
    );
  }

  return "";
}


export default function SupplyTracker() {
  const [supplies, setSupplies] = useState<Supply[]>([]);
  const [supplyDetails, setSupplyDetails] = useState<SupplyDetail[]>([]);
  const [selectedSupply, setSelectedSupply] = useState<string | null>(null);
  const { toast } = useToast();
  const {
    data,
    actions,
    state,
    objectId,
    isOwner,
    objectExists,
    hasValidData,
  } = useContract();
  const [modalOpen, setModalOpen] = useState(false);
  const account = useCurrentAccount();
  const client = useIotaClient();

  // const fetchSuppliesFromChain = async () => {
  //   if (!account?.address) return;

  //   try {
  //     const objects = await client.getOwnedObjects({
  //       owner: account.address,
  //       options: {
  //         showContent: true,
  //       },
  //     });

  //     console.log({ objects });

  //     // const supplyObjects = objects.data.filter(
  //     //   (obj) =>
  //     //     obj.data?.content?.dataType === "moveObject" &&
  //     //     obj.data.content.type.includes("tract_sc::tract::Supply")
  //     // );
  //     const supplyObjects = objects.data;

  //     const parsedSupplies: Supply[] = supplyObjects.map((obj) => {
  //       console.log("uhuu");
  //       const fields = (obj.data!.content as any).fields;
  //       console.log("hahah ", bytesToString(fields.name));
  //       return {
  //         id: obj.data!.objectId,
  //         name: bytesToString(fields.name),
  //         weight: Number(fields.weight),
  //         desc: bytesToString(fields.desc),
  //         destination: bytesToString(fields.destination),
  //         updateState: bytesToString(fields.updateState),
  //         status:bytesToString(fields.status),
  //         supply_id: fields.supply_id,
  //         createdAt: new Date(),
  //       };
  //     });
  //     console.log("hahah 2", parsedSupplies);

  //     setSupplies(parsedSupplies);
  //   } catch (err) {
  //     console.error("Failed to fetch supplies:", err);
  //     toast({
  //       title: "Error",
  //       description: "Failed to load supplies from blockchain",
  //       variant: "destructive",
  //     });
  //   }
  // };

  // Form states
  
  const fetchSuppliesFromChain = async () => {
  if (!account?.address) return;

  try {
    const res = await client.getOwnedObjects({
      owner: account.address,
      options: { showContent: true },
    });

    const allObjects = res.data;

    /* ===============================
       1. FILTER OBJECT DARI CHAIN
       =============================== */

    const supplyObjects = allObjects.filter(
      (obj) =>
        obj.data?.content?.dataType === "moveObject" &&
        obj.data.content.type.endsWith("::tract::Supply")
    );

    const detailObjects = allObjects.filter(
      (obj) =>
        obj.data?.content?.dataType === "moveObject" &&
        obj.data.content.type.endsWith("::tract::SupplyDetail")
    );

    /* ===============================
       2. PARSE SUPPLY
       =============================== */

    const supplies: Supply[] = supplyObjects.map((obj) => {
      const f = (obj.data!.content as any).fields;

      return {
        id: obj.data!.objectId,
        name: bytesToString(f.name),
        weight: Number(f.weight),
        desc: bytesToString(f.desc),
        destination: bytesToString(f.destination),
        createdAt: new Date(),
        updateState: "",
        status: "",
      };
    });

    /* ===============================
       3. PARSE SUPPLY DETAIL
       =============================== */

    const details: SupplyDetail[] = detailObjects.map((obj) => {
      const f = (obj.data!.content as any).fields;

      return {
        id: obj.data!.objectId,
        supplyId: f.supply_id,
        updateState: bytesToString(f.updateState),
        status: bytesToString(f.status),
        timestamp: new Date(),
      };
    });

    /* ===============================
       4. GROUP DETAIL BY SUPPLY ID
       =============================== */

    const detailsBySupplyId = details.reduce<
      Record<string, SupplyDetail[]>
    >((acc, detail) => {
      if (!acc[detail.supplyId]) {
        acc[detail.supplyId] = [];
      }
      acc[detail.supplyId].push(detail);
      return acc;
    }, {});

    /* ===============================
       5. MERGE KE SUPPLY
       =============================== */

    const mergedSupplies: Supply[] = supplies.map((supply) => {
      const supplyDetails = detailsBySupplyId[supply.id] ?? [];

      // ambil update terakhir (opsional)
      const latest = supplyDetails[0];

      return {
        ...supply,
        updateState: latest?.updateState ?? "",
        status: latest?.status ?? "",
      };
    });

    /* ===============================
       6. SET STATE
       =============================== */

    setSupplies(mergedSupplies);
    setSupplyDetails(details);

  } catch (err) {
    console.error("Failed to fetch supplies:", err);
    toast({
      title: "Error",
      description: "Failed to load supplies from blockchain",
      variant: "destructive",
    });
  }
};

  const [newSupply, setNewSupply] = useState({
    name: "",
    weight: "",
    desc: "",
    destination: "",
  });

  const [newDetail, setNewDetail] = useState({
    updateState: "",
    status: "",
  });

  const handleCreateSupply = async (e: React.FormEvent) => {
    e.preventDefault();

    console.log({ newSupply });

    await actions.insertSupply(
      newSupply.name,
      Number.parseFloat(newSupply.weight),
      newSupply.desc,
      newSupply.destination
    );

    setNewSupply({
      name: "",
      weight: "",
      desc: "",
      destination: "",
    });

    toast({
      title: "Supply Created",
      description: `${newSupply.name} has been registered on the blockchain.`,
    });

    // 🔥 REFRESH DATA DARI CHAIN
    if (account) {
      const objects = await client.getOwnedObjects({
        owner: account.address,
        options: { showContent: true },
      });

      const supplyObjects = objects.data.filter(
        (obj) =>
          obj.data?.content?.dataType === "moveObject" &&
          obj.data.content.type.includes("supply::Supply")
      );

      setSupplies(
        supplyObjects.map((obj) => {
          const fields = (obj.data!.content as any).fields;
          return {
            id: obj.data!.objectId,
            name: fields.name,
            weight: Number(fields.weight),
            desc: fields.desc,
            destination: fields.destination,
            createdAt: new Date(Number(fields.created_at)),
          };
        })
      );
    }
  };

  const handleUpdateSupply = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedSupply) {
      toast({
        title: "Error",
        description: "Please select a supply to update.",
        variant: "destructive",
      });
      return;
    }

    // Here you would call the IOTA smart contract
    // const detail: SupplyDetail = {
    //   id: `detail_${Date.now()}`,
    //   supplyId: selectedSupply,
    //   updateState: newDetail.updateState,
    //   status: newDetail.status,
    //   timestamp: new Date(),
    // };

    // setSupplyDetails([...supplyDetails, detail]);
    // setNewDetail({ updateState: "", status: "" });
    await actions.updateSupplyDetail(
      selectedSupply,
      newDetail.updateState,
      newDetail.status
    );

    toast({
      title: "Supply Updated",
      description: `Tracking information has been added to the blockchain.`,
    });
  };

  const getSupplyDetails = (supplyId: string) => {
    return supplyDetails
      .filter((detail) => detail.supplyId === supplyId)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  };

  const getStatusColor = (status: string) => {
    const statusLower = status.toLowerCase();
    if (statusLower.includes("delivered") || statusLower.includes("complete"))
      return "bg-emerald-500/10 text-emerald-500 border-emerald-500/20";
    if (statusLower.includes("transit") || statusLower.includes("progress"))
      return "bg-blue-500/10 text-blue-500 border-blue-500/20";
    if (statusLower.includes("pending") || statusLower.includes("warehouse"))
      return "bg-amber-500/10 text-amber-500 border-amber-500/20";
    return "bg-muted text-muted-foreground";
  };

  useEffect(() => {
  if (account?.address) {
    fetchSuppliesFromChain();
  }
}, [account?.address]);


  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-950">
      {/* Header */}
      <header className="border-b border-white/10 bg-black/20 backdrop-blur-xl">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-500">
                <Truck className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">
                  IOTA Supply Chain
                </h1>
                <p className="text-xs text-blue-400">
                  Blockchain Tracking Platform
                </p>
              </div>
            </div>
            {/* <Badge
              variant="outline"
              className="border-blue-500/30 bg-blue-500/10 text-blue-400"
            >
              Web3 Connected
            </Badge> */}
            {/* <div style={{
              padding: "0.5rem 0.5rem",
              borderRadius: "8px",
              textAlign: "center",
            }}>
              <div style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.5rem",
                marginBottom: "0.5rem"
              }}>
                <button
                  onClick={() => setModalOpen(true)}
                  style={{
                    background: "#43A047",
                    color: "white",
                    padding: "0.5rem 1rem",
                    borderRadius: "30px",
                    border: "none",
                    fontWeight: "600",
                    cursor: "pointer"
                  }}
                >
                  Connect Wallet
                </button>
                <ConnectModal
                  open={modalOpen}
                  onOpenChange={(isOpen) => setModalOpen(isOpen)}
                />
              </div>
            </div> */}
            {account ? (
              <Badge className="border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                Connected: {account.address.slice(0, 6)}...
              </Badge>
            ) : (
              <button onClick={() => setModalOpen(true)}>Connect Wallet</button>
            )}
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Forms Section */}
          <div className="space-y-6 lg:col-span-1">
            <Tabs defaultValue="create" className="w-full">
              <TabsList className="grid w-full grid-cols-2 bg-black/40">
                <TabsTrigger value="create">Create Supply</TabsTrigger>
                <TabsTrigger value="update">Update Status</TabsTrigger>
              </TabsList>

              <TabsContent value="create">
                <Card className="border-white/10 bg-black/40 backdrop-blur-xl">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-white">
                      <Plus className="h-5 w-5" />
                      Register New Supply
                    </CardTitle>
                    <CardDescription className="text-slate-400">
                      Create a new supply entry on the IOTA blockchain
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleCreateSupply} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="name" className="text-slate-300">
                          <Package className="inline h-4 w-4 mr-1" />
                          Supply Name
                        </Label>
                        <Input
                          id="name"
                          value={newSupply.name}
                          onChange={(e) =>
                            setNewSupply({ ...newSupply, name: e.target.value })
                          }
                          placeholder="e.g., Electronics Shipment"
                          className="border-white/10 bg-black/20 text-white placeholder:text-slate-500"
                          required
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="weight" className="text-slate-300">
                          <Weight className="inline h-4 w-4 mr-1" />
                          Weight (kg)
                        </Label>
                        <Input
                          id="weight"
                          type="number"
                          value={newSupply.weight}
                          onChange={(e) =>
                            setNewSupply({
                              ...newSupply,
                              weight: e.target.value,
                            })
                          }
                          placeholder="0"
                          className="border-white/10 bg-black/20 text-white placeholder:text-slate-500"
                          required
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="desc" className="text-slate-300">
                          <FileText className="inline h-4 w-4 mr-1" />
                          Description
                        </Label>
                        <Textarea
                          id="desc"
                          value={newSupply.desc}
                          onChange={(e) =>
                            setNewSupply({ ...newSupply, desc: e.target.value })
                          }
                          placeholder="Describe the supply contents..."
                          className="border-white/10 bg-black/20 text-white placeholder:text-slate-500 min-h-20"
                          required
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="destination" className="text-slate-300">
                          <MapPin className="inline h-4 w-4 mr-1" />
                          Destination
                        </Label>
                        <Input
                          id="destination"
                          value={newSupply.destination}
                          onChange={(e) =>
                            setNewSupply({
                              ...newSupply,
                              destination: e.target.value,
                            })
                          }
                          placeholder="e.g., New York, USA"
                          className="border-white/10 bg-black/20 text-white placeholder:text-slate-500"
                          required
                        />
                      </div>

                      <Button
                        type="submit"
                        className="w-full bg-orange-500 hover:bg-orange-600 text-white"
                      >
                        Register on Blockchain
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="update">
                <Card className="border-white/10 bg-black/40 backdrop-blur-xl">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-white">
                      <Clock className="h-5 w-5" />
                      Update Supply Status
                    </CardTitle>
                    <CardDescription className="text-slate-400">
                      Add tracking information to existing supply
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleUpdateSupply} className="space-y-4">
                      <div className="space-y-2">
                        <Label
                          htmlFor="supply-select"
                          className="text-slate-300"
                        >
                          Select Supply
                        </Label>
                        <select
                          id="supply-select"
                          value={selectedSupply || ""}
                          onChange={(e) => setSelectedSupply(e.target.value)}
                          className="flex h-10 w-full rounded-md border border-white/10 bg-black/20 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          required
                        >
                          <option value="" className="bg-slate-900">
                            Select a supply...
                          </option>
                          {supplies.map((supply) => (
                            <option
                              key={supply.id}
                              value={supply.id}
                              className="bg-slate-900"
                            >
                              {supply.name} → {supply.destination}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="updateState" className="text-slate-300">
                          Location Update
                        </Label>
                        <Input
                          id="updateState"
                          value={newDetail.updateState}
                          onChange={(e) =>
                            setNewDetail({
                              ...newDetail,
                              updateState: e.target.value,
                            })
                          }
                          placeholder="e.g., Arrived at distribution center"
                          className="border-white/10 bg-black/20 text-white placeholder:text-slate-500"
                          required
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="status" className="text-slate-300">
                          Status
                        </Label>
                        <Input
                          id="status"
                          value={newDetail.status}
                          onChange={(e) =>
                            setNewDetail({
                              ...newDetail,
                              status: e.target.value,
                            })
                          }
                          placeholder="e.g., In Transit"
                          className="border-white/10 bg-black/20 text-white placeholder:text-slate-500"
                          required
                        />
                      </div>

                      <Button
                        type="submit"
                        className="w-full bg-blue-500 hover:bg-blue-600 text-white"
                      >
                        Add Update to Blockchain
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>

            {/* Stats Card */}
            <Card className="border-white/10 bg-black/40 backdrop-blur-xl">
              <CardHeader>
                <CardTitle className="text-white">
                  Platform Statistics
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Total Supplies</span>
                  <span className="text-2xl font-bold text-white">
                    {supplies.length}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Total Updates</span>
                  <span className="text-2xl font-bold text-blue-400">
                    {supplyDetails.length}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Tracking Dashboard */}
          <div className="lg:col-span-2">
            <Card className="border-white/10 bg-black/40 backdrop-blur-xl">
              <CardHeader>
                <CardTitle className="text-white">Active Shipments</CardTitle>
                <CardDescription className="text-slate-400">
                  Track all supplies registered on the IOTA blockchain
                </CardDescription>
              </CardHeader>
              <CardContent>
                {supplies.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <Package className="h-16 w-16 text-slate-600 mb-4" />
                    <h3 className="text-lg font-semibold text-slate-400 mb-2">
                      No supplies yet
                    </h3>
                    <p className="text-sm text-slate-500">
                      Create your first supply to start tracking
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {supplies.map((supply) => {
                      const details = getSupplyDetails(supply.id);
                      const latestDetail = details[0];

                      return (
                        <Card
                          key={supply.id}
                          className="border-white/10 bg-gradient-to-br from-slate-900/50 to-blue-900/20"
                        >
                          <CardHeader>
                            <div className="flex items-start justify-between">
                              <div className="space-y-1">
                                <CardTitle className="text-white flex items-center gap-2">
                                  {supply.name}
                                  {latestDetail && (
                                    <Badge
                                      className={getStatusColor(
                                        latestDetail.status
                                      )}
                                    >
                                      {latestDetail.status}
                                    </Badge>
                                  )}
                                </CardTitle>
                                <CardDescription className="text-slate-400">
                                  ID: {supply.id.slice(0, 20)}...
                                </CardDescription>
                              </div>
                              <div className="text-right">
                                <div className="text-sm text-slate-400">
                                  Weight
                                </div>
                                <div className="text-xl font-bold text-orange-400">
                                  {supply.weight} kg
                                </div>
                              </div>
                            </div>
                          </CardHeader>
                          <CardContent className="space-y-4">
                            <div className="grid gap-3 md:grid-cols-2">
                              <div>
                                <div className="text-sm text-slate-400 mb-1">
                                  Description
                                </div>
                                <div className="text-white">{supply.desc}</div>
                              </div>
                              <div>
                                <div className="text-sm text-slate-400 mb-1 flex items-center gap-1">
                                  <MapPin className="h-3 w-3" />
                                  Destination
                                </div>
                                <div className="text-white font-medium">
                                  {supply.destination}
                                </div>
                              </div>
                            </div>

                            {details.length > 0 && (
                              <div className="border-t border-white/10 pt-4">
                                <h4 className="text-sm font-semibold text-slate-300 mb-3">
                                  Tracking History
                                </h4>
                                <div className="space-y-2">
                                  {details.map((detail) => (
                                    <div
                                      key={detail.id}
                                      className="flex items-start gap-3 rounded-lg border border-white/5 bg-black/20 p-3"
                                    >
                                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-500/20">
                                        <Clock className="h-4 w-4 text-blue-400" />
                                      </div>
                                      <div className="flex-1">
                                        <div className="text-sm font-medium text-white">
                                          {detail.updateState}
                                        </div>
                                        <div className="text-xs text-slate-400 mt-1">
                                          {detail.timestamp.toLocaleString()}
                                        </div>
                                      </div>
                                      <Badge
                                        variant="outline"
                                        className={getStatusColor(
                                          detail.status
                                        )}
                                      >
                                        {detail.status}
                                      </Badge>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
