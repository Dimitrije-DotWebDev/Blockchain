import {
  Injectable,
  signal,
  effect
} from '@angular/core';

import { Activity } from '../../shared/models/activity.model';
import { BlockchainBlock } from '../models/blockchain-block.model';
import { generateActivityHash } from '../utils/hash.util';
import { EthereumService } from './ethereum.service';
import { AuthService } from '../../core/auth/auth.service';
import { ChallengeBlockchainService } from './challenge-blockchain.service';
import { ChallengeService } from '../../core/challenge/challenge.service';

@Injectable({
  providedIn: 'root'
})
export class BlockchainService {

  private chain =
    signal<BlockchainBlock[]>([]);

  private readonly storageKey =
    'blockchain_blocks';

  constructor(
    private ethereumService: EthereumService,
    private authService: AuthService,
    private challengeBlockchainService: ChallengeBlockchainService,
    private challengeService: ChallengeService
  ) {

    effect(() => {

      const user =
        this.authService.currentUser();

      this.chain.set([]);

      if (!user) {
        return;
      }

      this.loadChain();
    });
  }

  // =================================================
  // STORAGE KEY
  // =================================================

  private getStorageKey(): string | null {

    const userId =
      this.authService.getUserId();

    if (!userId) {
      return null;
    }

    return `${this.storageKey}_${userId}`;
  }

  // =================================================
  // CHAIN
  // =================================================

  getChain(): BlockchainBlock[] {
    return this.chain();
  }

  getLastBlock(): BlockchainBlock | null {

    const blocks =
      this.chain();

    if (blocks.length === 0) {
      return null;
    }

    return blocks[blocks.length - 1];
  }

  addBlock(
    block: BlockchainBlock
  ): void {

    this.chain.update(blocks => {

      const existingIndex =
        blocks.findIndex(
          b =>
            b.activityId ===
            block.activityId
        );

      if (existingIndex >= 0) {

        const updated =
          [...blocks];

        updated[existingIndex] =
          block;

        return updated;
      }

      return [
        ...blocks,
        block
      ];
    });

    this.saveChain();
  }

  getBlockByActivityId(
    activityId: string
  ): BlockchainBlock | undefined {

    return this.chain().find(
      block =>
        block.activityId ===
        activityId
    );
  }

  // =================================================
  // LOCAL STORAGE
  // =================================================

  private loadChain(): void {

    const storageKey =
      this.getStorageKey();

    if (!storageKey) {

      this.chain.set([]);

      return;
    }

    const data =
      localStorage.getItem(
        storageKey
      );

    if (!data) {

      this.chain.set([]);

      return;
    }

    try {

      const blocks =
        JSON.parse(data) as BlockchainBlock[];

      this.chain.set(blocks);

    } catch (error) {

      console.error(
        'FAILED TO LOAD BLOCKCHAIN:',
        error
      );

      this.chain.set([]);
    }
  }

  reloadChain(): void {
    this.loadChain();
  }

  private saveChain(): void {

    const storageKey =
      this.getStorageKey();

    if (!storageKey) {
      return;
    }

    localStorage.setItem(
      storageKey,
      JSON.stringify(
        this.chain()
      )
    );
  }

  // =================================================
  // BLOCK CREATION
  // =================================================

  async createBlock(
    activity: Activity,
    previousHash: string
  ): Promise<BlockchainBlock> {

    const hash =
      await generateActivityHash({
        userId: activity.userId,
        type: activity.type,
        description: activity.description,
        timestamp: activity.timestamp,
        duration: activity.duration,
        intensity: activity.intensity,
        previousHash
      });

    return {
      activityId: activity.id,
      hash,
      previousHash
    };
  }

  // =================================================
  // BUILD CHAIN
  // =================================================

  async buildChain(
    activities: Activity[]
  ): Promise<BlockchainBlock[]> {

    const blocks: BlockchainBlock[] = [];

    let previousHash = 'GENESIS';

    for (const activity of activities) {

      const storedBlock =
        this.getBlockByActivityId(
          activity.id
        );

      if (storedBlock) {

        blocks.push(storedBlock);

        previousHash =
          storedBlock.hash;

        continue;
      }

      const block =
        await this.createBlock(
          activity,
          previousHash
        );

      blocks.push(block);

      previousHash =
        block.hash;
    }

    return blocks;
  }

  // =================================================
  // VERIFY BLOCK AGAINST SEPOLIA
  // =================================================

  async verifyBlock(
    block: BlockchainBlock,
    expectedPreviousHash: string,
    activity?: Activity
  ): Promise<boolean> {

    if (
      block.previousHash !==
      expectedPreviousHash
    ) {
      return false;
    }

    if (
      activity &&
      block.onChainRecords?.length
    ) {
      const results = await Promise.all(
        block.onChainRecords.map(record =>
          this.challengeBlockchainService
            .verifyActivityRecord(
              activity,
              record
            )
        )
      );

      return results.every(Boolean);
    }

    if (activity) {
      const matchingChallenges =
        this.challengeService
          .getAllChallenges()()
          .filter(challenge =>
            this.challengeBlockchainService
              .getEligibleActivities(
                challenge,
                [activity]
              ).length > 0
          );

      if (matchingChallenges.length > 0) {
        const results = await Promise.all(
          matchingChallenges.map(challenge =>
            this.challengeBlockchainService
              .verifyActivityInChallenge(
                challenge,
                activity
              )
          )
        );

        return results.some(Boolean);
      }
    }

    if (!block.transactionHash) {
      return false;
    }

    try {

      const blockchainData =
        await this.ethereumService.getTransactionData(
          block.transactionHash
        );

      if (!blockchainData) {
        return false;
      }

      const blockchainHash =
        blockchainData.startsWith('0x')
          ? blockchainData.substring(2)
          : blockchainData;

      const matches =
        blockchainHash.toLowerCase() ===
        block.hash.toLowerCase();

      console.log(
        'VERIFY COMPARISON:',
        {
          blockchainHash,
          localHash: block.hash,
          matches
        }
      );

      return matches;

    } catch (error) {

      console.error(
        'BLOCKCHAIN VERIFICATION FAILED:',
        error
      );

      return false;
    }
  }

  // =================================================
  // VERIFY ENTIRE CHAIN AGAINST SEPOLIA
  // =================================================

  async verifyChain(
    blocks: BlockchainBlock[],
    activities: Activity[]
  ): Promise<boolean[]> {

    const results: boolean[] = [];

    for (
      let i = 0;
      i < blocks.length;
      i++
    ) {

      const expectedPreviousHash =
        i === 0
          ? 'GENESIS'
          : blocks[i - 1].hash;

      const isValid =
        await this.verifyBlock(
          blocks[i],
          expectedPreviousHash,
          activities.find(
            activity =>
              activity.id === blocks[i].activityId
          )
        );

      results.push(isValid);
    }

    return results;
  }

  // =================================================
  // VALIDATE LOCAL CHAIN
  // =================================================

  async validateChain(
    activities: Activity[],
    blocks: BlockchainBlock[]
  ): Promise<boolean> {

    const brokenIndex =
      await this.findBrokenBlockIndex(
        activities,
        blocks
      );

    return brokenIndex === -1;
  }

  // =================================================
  // FIND BROKEN LOCAL BLOCK
  // =================================================

  async findBrokenBlockIndex(
    activities: Activity[],
    blocks: BlockchainBlock[]
  ): Promise<number> {

    if (
      activities.length !==
      blocks.length
    ) {

      return Math.min(
        activities.length,
        blocks.length
      );
    }

    for (
      let i = 0;
      i < activities.length;
      i++
    ) {

      const activity =
        activities[i];

      const block =
        blocks[i];

      const expectedPreviousHash =
        i === 0
          ? 'GENESIS'
          : blocks[i - 1].hash;

      if (
        block.activityId !==
        activity.id
      ) {

        return i;
      }

      if (
        block.previousHash !==
        expectedPreviousHash
      ) {

        return i;
      }

      const expectedBlock =
        await this.createBlock(
          activity,
          block.previousHash
        );

      if (
        block.hash !==
        expectedBlock.hash
      ) {

        return i;
      }
    }

    return -1;
  }
}
