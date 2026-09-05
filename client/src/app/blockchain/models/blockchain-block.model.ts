export interface BlockchainBlock {
  activityId: string;
  hash: string;
  previousHash: string;
  transactionHash?: string;
  onChainRecords?: ActivityOnChainRecord[];
}

export interface ActivityOnChainRecord {
  challengeId: string;
  contractAddress: string;
  walletAddress: string;
  transactionHash: string;
}
