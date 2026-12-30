import {
  Address,
  BASE_FEE,
  Contract,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { hexToBytes32 } from "./ids";
import {
  STELLAR_NETWORK_CONFIGS,
  type StellarNetwork,
  assertValidSorobanContract,
  assertValidStellarAccount,
} from "./network";

export type AwardStatus = "Active" | "Completed" | "Cancelled";

export interface EscrowConfig {
  programmeId: string;
  admin: string;
  financeOfficer: string;
  token: string;
  maxAwardAmount: bigint;
  paused: boolean;
  totalFunded: bigint;
  totalReserved: bigint;
  totalReleased: bigint;
  totalRefunded: bigint;
}

export interface EscrowBalances {
  totalFunded: bigint;
  totalReserved: bigint;
  totalReleased: bigint;
  totalRefunded: bigint;
  unallocatedBalance: bigint;
  contractBalance: bigint;
}

export interface CreateAwardParams {
  awardIdHex: string;
  recipient: string;
  totalAmount: bigint;
  trancheCount: number;
  deadline?: bigint;
}

export interface ReleaseTrancheParams {
  awardIdHex: string;
  releaseIdHex: string;
  amount: bigint;
  conditionHashHex: string;
}

export interface GrantEscrowClientOptions {
  contractId: string;
  network?: StellarNetwork;
  rpcUrl?: string;
}

export interface SubmittedTxResult {
  hash: string;
  status: "successful" | "failed" | "unknown";
  explorerUrl: string;
  error?: string;
}

function assertPositiveAmount(amount: bigint, label = "amount"): void {
  if (amount <= 0n) {
    throw new Error(`${label} must be greater than zero`);
  }
}

export function encodeBytes32ScVal(hex: string): xdr.ScVal {
  return nativeToScVal(Buffer.from(hexToBytes32(hex)), { type: "bytes" });
}

export function encodeInitializeArgs(params: {
  programmeIdHex: string;
  admin: string;
  financeOfficer: string;
  tokenContractId: string;
  maxAwardAmount: bigint;
}): xdr.ScVal[] {
  assertValidStellarAccount(params.admin, "admin");
  assertValidStellarAccount(params.financeOfficer, "financeOfficer");
  assertValidSorobanContract(params.tokenContractId, "tokenContractId");
  assertPositiveAmount(params.maxAwardAmount, "maxAwardAmount");

  return [
    encodeBytes32ScVal(params.programmeIdHex),
    new Address(params.admin).toScVal(),
    new Address(params.financeOfficer).toScVal(),
    new Address(params.tokenContractId).toScVal(),
    nativeToScVal(params.maxAwardAmount, { type: "i128" }),
  ];
}

export function encodeFundArgs(funder: string, amount: bigint): xdr.ScVal[] {
  assertValidStellarAccount(funder, "funder");
  assertPositiveAmount(amount, "amount");
  return [new Address(funder).toScVal(), nativeToScVal(amount, { type: "i128" })];
}

export function encodeCreateAwardArgs(params: CreateAwardParams): xdr.ScVal[] {
  assertValidStellarAccount(params.recipient, "recipient");
  assertPositiveAmount(params.totalAmount, "totalAmount");
  if (!Number.isInteger(params.trancheCount) || params.trancheCount <= 0) {
    throw new Error("trancheCount must be a positive integer");
  }
  const deadline = params.deadline ?? 0n;
  if (deadline < 0n) {
    throw new Error("deadline must be non-negative");
  }

  return [
    encodeBytes32ScVal(params.awardIdHex),
    new Address(params.recipient).toScVal(),
    nativeToScVal(params.totalAmount, { type: "i128" }),
    nativeToScVal(params.trancheCount, { type: "u32" }),
    nativeToScVal(deadline, { type: "u64" }),
  ];
}

export function encodeReleaseTrancheArgs(params: ReleaseTrancheParams): xdr.ScVal[] {
  assertPositiveAmount(params.amount, "amount");
  return [
    encodeBytes32ScVal(params.awardIdHex),
    encodeBytes32ScVal(params.releaseIdHex),
    nativeToScVal(params.amount, { type: "i128" }),
    encodeBytes32ScVal(params.conditionHashHex),
  ];
}

export function encodeCancelAwardArgs(awardIdHex: string, reasonHashHex: string): xdr.ScVal[] {
  return [encodeBytes32ScVal(awardIdHex), encodeBytes32ScVal(reasonHashHex)];
}

export function encodeSetPausedArgs(paused: boolean, reasonHashHex: string): xdr.ScVal[] {
  return [nativeToScVal(paused, { type: "bool" }), encodeBytes32ScVal(reasonHashHex)];
}

export function encodeRefundArgs(
  destination: string,
  amount: bigint,
  reasonHashHex: string
): xdr.ScVal[] {
  assertValidStellarAccount(destination, "destination");
  assertPositiveAmount(amount, "amount");
  return [
    new Address(destination).toScVal(),
    nativeToScVal(amount, { type: "i128" }),
    encodeBytes32ScVal(reasonHashHex),
  ];
}

/**
 * Non-custodial Soroban client for CuraGrant's `grant-escrow` contract.
 * Assembles unsigned XDR transactions for browser wallet (Freighter) signing
 * and performs read-only RPC simulations for balance/status reconciliation.
 */
export class GrantEscrowClient {
  public readonly contractId: string;
  public readonly network: StellarNetwork;
  public readonly rpcUrl: string;
  public readonly networkPassphrase: string;
  private readonly server: rpc.Server;
  private readonly contract: Contract;

  constructor(options: GrantEscrowClientOptions) {
    assertValidSorobanContract(options.contractId, "contractId");
    const network = options.network ?? "testnet";
    const netCfg = STELLAR_NETWORK_CONFIGS[network];

    this.contractId = options.contractId;
    this.network = network;
    this.rpcUrl = options.rpcUrl ?? netCfg.rpcUrl;
    this.networkPassphrase = netCfg.networkPassphrase;
    this.server = new rpc.Server(this.rpcUrl);
    this.contract = new Contract(this.contractId);
  }

  async prepareUnsignedTx(
    sourcePublicKey: string,
    method: string,
    args: xdr.ScVal[]
  ): Promise<string> {
    assertValidStellarAccount(sourcePublicKey, "sourcePublicKey");
    const sourceAccount = await this.server.getAccount(sourcePublicKey);
    const tx = new TransactionBuilder(sourceAccount, {
      fee: BASE_FEE,
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(this.contract.call(method, ...args))
      .setTimeout(300)
      .build();

    const prepared = await this.server.prepareTransaction(tx);
    return prepared.toXDR();
  }

  buildFundTx(funder: string, amount: bigint): Promise<string> {
    return this.prepareUnsignedTx(funder, "fund", encodeFundArgs(funder, amount));
  }

  buildCreateAwardTx(financeOfficer: string, params: CreateAwardParams): Promise<string> {
    return this.prepareUnsignedTx(
      financeOfficer,
      "create_award",
      encodeCreateAwardArgs(params)
    );
  }

  buildReleaseTrancheTx(financeOfficer: string, params: ReleaseTrancheParams): Promise<string> {
    return this.prepareUnsignedTx(
      financeOfficer,
      "release_tranche",
      encodeReleaseTrancheArgs(params)
    );
  }

  buildCancelAwardTx(admin: string, awardIdHex: string, reasonHashHex: string): Promise<string> {
    return this.prepareUnsignedTx(
      admin,
      "cancel_award",
      encodeCancelAwardArgs(awardIdHex, reasonHashHex)
    );
  }

  buildSetPausedTx(admin: string, paused: boolean, reasonHashHex: string): Promise<string> {
    return this.prepareUnsignedTx(
      admin,
      "set_paused",
      encodeSetPausedArgs(paused, reasonHashHex)
    );
  }

  buildRefundTx(
    admin: string,
    destination: string,
    amount: bigint,
    reasonHashHex: string
  ): Promise<string> {
    return this.prepareUnsignedTx(
      admin,
      "refund",
      encodeRefundArgs(destination, amount, reasonHashHex)
    );
  }

  async simulateReadOnly<T>(
    viewerPublicKey: string,
    method: string,
    args: xdr.ScVal[] = []
  ): Promise<T> {
    assertValidStellarAccount(viewerPublicKey, "viewerPublicKey");
    const account = await this.server.getAccount(viewerPublicKey);
    const tx = new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(this.contract.call(method, ...args))
      .setTimeout(60)
      .build();

    const sim = await this.server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim)) {
      throw new Error(`Soroban simulation failed for ${method}: ${sim.error}`);
    }
    if (!sim.result) {
      throw new Error(`Soroban simulation returned no result for ${method}`);
    }
    return scValToNative(sim.result.retval) as T;
  }

  async getBalances(viewerPublicKey: string): Promise<EscrowBalances> {
    const raw = await this.simulateReadOnly<{
      total_funded: bigint;
      total_reserved: bigint;
      total_released: bigint;
      total_refunded: bigint;
      unallocated_balance: bigint;
      contract_balance: bigint;
    }>(viewerPublicKey, "get_balances");

    return {
      totalFunded: BigInt(raw.total_funded),
      totalReserved: BigInt(raw.total_reserved),
      totalReleased: BigInt(raw.total_released),
      totalRefunded: BigInt(raw.total_refunded),
      unallocatedBalance: BigInt(raw.unallocated_balance),
      contractBalance: BigInt(raw.contract_balance),
    };
  }

  isReleased(viewerPublicKey: string, releaseIdHex: string): Promise<boolean> {
    return this.simulateReadOnly<boolean>(viewerPublicKey, "is_released", [
      encodeBytes32ScVal(releaseIdHex),
    ]);
  }

  /**
   * Broadcasts a wallet-signed XDR transaction to Soroban RPC and polls for authoritative
   * confirmation. Polling timeouts strictly return `status: "unknown"` (PRD FR-24 / Appendix C).
   */
  async submitSignedXdr(signedXdr: string, maxAttempts = 20, intervalMs = 1500): Promise<SubmittedTxResult> {
    const tx = TransactionBuilder.fromXDR(signedXdr, this.networkPassphrase);
    const sendRes = await this.server.sendTransaction(tx);
    const explorerBase =
      this.network === "mainnet"
        ? "https://stellar.expert/explorer/public/tx"
        : "https://stellar.expert/explorer/testnet/tx";
    const explorerUrl = `${explorerBase}/${sendRes.hash}`;

    if (sendRes.status === "ERROR") {
      return {
        hash: sendRes.hash,
        status: "failed",
        explorerUrl,
        error: "Soroban RPC rejected transaction submission.",
      };
    }

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const txRes = await this.server.getTransaction(sendRes.hash);
      if (txRes.status === rpc.Api.GetTransactionStatus.SUCCESS) {
        return { hash: sendRes.hash, status: "successful", explorerUrl };
      }
      if (txRes.status === rpc.Api.GetTransactionStatus.FAILED) {
        return {
          hash: sendRes.hash,
          status: "failed",
          explorerUrl,
          error: "Transaction failed on-chain.",
        };
      }
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }

    return {
      hash: sendRes.hash,
      status: "unknown",
      explorerUrl,
      error: "Confirmation timed out; reconcile against Stellar Explorer/Horizon before retrying.",
    };
  }
}
