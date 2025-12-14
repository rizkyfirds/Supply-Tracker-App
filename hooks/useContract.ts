"use client";

import { useEffect, useState } from "react";
import {
  useCurrentAccount,
  useIotaClient,
  useIotaClientQuery,
  useSignAndExecuteTransaction,
} from "@iota/dapp-kit";
import { Transaction } from "@iota/iota-sdk/transactions";
import type { IotaObjectData } from "@iota/iota-sdk/client";
import { TESTNET_PACKAGE_ID } from "@/lib/config";

/* ============================================================================
 * CONTRACT CONFIG
 * ========================================================================== */

const PACKAGE_ID = TESTNET_PACKAGE_ID;
const CONTRACT_MODULE = "tract";

const CONTRACT_METHODS = {
  INSERT_SUPPLY: "insertSupply",
  UPDATE_SUPPLY_DETAIL: "updateSupplyDetail",
} as const;

/* ============================================================================
 * HELPERS
 * ========================================================================== */

const toBytes = (value: string): number[] =>
  Array.from(new TextEncoder().encode(value));

function extractOwner(data: IotaObjectData): string | null {
  if (data.content?.dataType !== "moveObject") return null;

  const owner =
    data.owner &&
    typeof data.owner === "object" &&
    "AddressOwner" in data.owner
      ? String(data.owner.AddressOwner)
      : null;

  return owner;
}

/* ============================================================================
 * TYPES
 * ========================================================================== */

export interface ContractData {
  owner: string;
}

export interface ContractState {
  isLoading: boolean;
  isPending: boolean;
  isConfirming: boolean;
  isConfirmed: boolean;
  hash?: string;
  error: Error | null;
}

export interface ContractActions {
  insertSupply(
    name: string,
    weight: number,
    desc: string,
    destination: string
  ): Promise<void>;

  updateSupplyDetail(
    supplyId: string,
    updateState: string,
    status: string
  ): Promise<void>;

  clearObject(): void;
}

/* ============================================================================
 * MAIN HOOK
 * ========================================================================== */

export const useContract = () => {
  const currentAccount = useCurrentAccount();
  const address = currentAccount?.address;

  const iotaClient = useIotaClient();
  const { mutate: signAndExecute, isPending } =
    useSignAndExecuteTransaction();

  const [objectId, setObjectId] = useState<string | null>(null);
  const [hash, setHash] = useState<string>();
  const [isLoading, setIsLoading] = useState(false);
  const [txError, setTxError] = useState<Error | null>(null);

  /* ------------------------------------------------------------------------
   * Read objectId from URL hash
   * ---------------------------------------------------------------------- */

  useEffect(() => {
    if (typeof window !== "undefined") {
      const hash = window.location.hash.replace("#", "");
      if (hash) setObjectId(hash);
    }
  }, []);

  /* ------------------------------------------------------------------------
   * Fetch Object
   * ---------------------------------------------------------------------- */

  const { data, isPending: isFetching, error: queryError } =
    useIotaClientQuery(
      "getObject",
      {
        id: objectId!,
        options: { showContent: true, showOwner: true },
      },
      { enabled: !!objectId }
    );

  const owner = data?.data ? extractOwner(data.data) : null;
  const isOwner = !!owner && owner.toLowerCase() === address?.toLowerCase();

  /* ------------------------------------------------------------------------
   * INSERT SUPPLY
   * ---------------------------------------------------------------------- */

  const insertSupply: ContractActions["insertSupply"] = async (
    name,
    weight,
    desc,
    destination
  ) => {
    try {
      setIsLoading(true);
      setTxError(null);
      setHash(undefined);

      const tx = new Transaction();

      tx.moveCall({
        target: `${PACKAGE_ID}::${CONTRACT_MODULE}::${CONTRACT_METHODS.INSERT_SUPPLY}`,
        arguments: [
          tx.pure.vector("u8", toBytes(name)),
          tx.pure.u16(weight),
          tx.pure.vector("u8", toBytes(desc)),
          tx.pure.vector("u8", toBytes(destination)),
        ],
      });

      signAndExecute(
        { transaction: tx },
        {
          onSuccess: async ({ digest }) => {
            setHash(digest);

            const { effects } =
              await iotaClient.waitForTransaction({
                digest,
                options: { showEffects: true },
              });

            const createdId =
              effects?.created?.[0]?.reference?.objectId;

            if (createdId) {
              setObjectId(createdId);
              window.location.hash = createdId;
            }

            setIsLoading(false);
          },
          onError: (err) => {
            setTxError(err as Error);
            setIsLoading(false);
          },
        }
      );
    } catch (err) {
      setTxError(err as Error);
      setIsLoading(false);
    }
  };

  /* ------------------------------------------------------------------------
   * UPDATE SUPPLY DETAIL
   * ---------------------------------------------------------------------- */

  const updateSupplyDetail: ContractActions["updateSupplyDetail"] =
    async (supplyId, updateState, status) => {
      try {
        setIsLoading(true);
        setTxError(null);
        setHash(undefined);

        const tx = new Transaction();

        tx.moveCall({
          target: `${PACKAGE_ID}::${CONTRACT_MODULE}::${CONTRACT_METHODS.UPDATE_SUPPLY_DETAIL}`,
          arguments: [
            tx.object(supplyId),
            tx.pure.vector("u8", toBytes(updateState)),
            tx.pure.vector("u8", toBytes(status)),
          ],
        });

        signAndExecute(
          { transaction: tx },
          {
            onSuccess: async ({ digest }) => {
              setHash(digest);
              await iotaClient.waitForTransaction({ digest });
              setIsLoading(false);
            },
            onError: (err) => {
              setTxError(err as Error);
              setIsLoading(false);
            },
          }
        );
      } catch (err) {
        setTxError(err as Error);
        setIsLoading(false);
      }
    };

  /* ------------------------------------------------------------------------
   * CLEAR
   * ---------------------------------------------------------------------- */

  const clearObject = () => {
    setObjectId(null);
    setTxError(null);
    if (typeof window !== "undefined") {
      window.location.hash = "";
    }
  };

  /* ------------------------------------------------------------------------
   * RETURN
   * ---------------------------------------------------------------------- */

  return {
    data: owner ? ({ owner } as ContractData) : null,
    actions: {
      insertSupply,
      updateSupplyDetail,
      clearObject,
    },
    state: {
      isLoading: isLoading || isPending || isFetching,
      isPending,
      isConfirming: false,
      isConfirmed: !!hash && !isPending && !isLoading,
      hash,
      error: queryError || txError,
    },
    objectId,
    isOwner,
    objectExists: !!data?.data,
    hasValidData: !!owner,
  };
};
