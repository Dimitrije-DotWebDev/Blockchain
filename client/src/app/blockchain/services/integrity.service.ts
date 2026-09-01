import { Injectable } from '@angular/core';

import { Activity } from '../../shared/models/activity.model';
import { BlockchainBlock } from '../models/blockchain-block.model';
import { BlockchainService } from './blockchain.service';
import { EthereumService } from './ethereum.service';

@Injectable({
  providedIn: 'root'
})
export class IntegrityService {

  constructor(
    private blockchainService: BlockchainService,
    private ethereumService: EthereumService
  ) {}

  async verifyBlockOnBlockchain(
    activity: Activity,
    block: BlockchainBlock
  ): Promise<boolean> {

    if (!block.transactionHash) {
      return false;
    }

    const blockchainData =
      await this.ethereumService.getTransactionData(
        block.transactionHash
      );

    if (!blockchainData) {
      return false;
    }

    const blockchainHash =
      blockchainData.startsWith('0x')
        ? blockchainData.slice(2)
        : blockchainData;

    if (blockchainHash !== block.hash) {
      return false;
    }

    const expectedBlock =
      await this.blockchainService.createBlock(
        activity,
        block.previousHash
      );

    return expectedBlock.hash === block.hash;
  }
}