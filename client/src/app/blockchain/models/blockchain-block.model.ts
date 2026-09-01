export interface BlockchainBlock {
  activityId: string;
  hash: string;
  previousHash: string;
  transactionHash?: string;

}