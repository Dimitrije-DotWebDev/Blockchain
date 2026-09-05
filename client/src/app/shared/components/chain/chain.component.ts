import { Component, Input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

import { Activity } from '../../models/activity.model';
import { BlockchainBlock } from '../../../blockchain/models/blockchain-block.model';
import { BlockchainService } from '../../../blockchain/services/blockchain.service';

@Component({
  selector: 'app-chain',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './chain.component.html',
  styleUrl: './chain.component.scss',
})
export class ChainComponent {

  @Input() activities: Activity[] = [];

  @Input() blocks: BlockchainBlock[] = [];

  @Input() brokenIndex = -1;

  selectedIndex: number | null = null;

  verificationStatus = signal<
      'idle'
      | 'checking'
      | 'valid'
      | 'tampered'
    >('idle');

  chainVerificationStatus = signal<
      'idle'
      | 'checking'
      | 'valid'
      | 'tampered'
    >('idle');
  constructor(
    private blockchainService: BlockchainService
  ) {}

  // =================================================
  // GET BLOCK FOR ACTIVITY
  // =================================================

  getBlockForActivity(
    activityId: string
  ): BlockchainBlock | undefined {

    return this.blocks.find(
      block =>
        block.activityId === activityId
    );
  }

  // =================================================
  // SELECT BLOCK
  // =================================================

  selectBlock(index: number): void {

    if (this.selectedIndex === index) {

      this.selectedIndex = null;

      this.verificationStatus.set('idle');

      return;
    }

    this.selectedIndex = index;

    this.verificationStatus.set('idle');
  }

  // =================================================
  // VERIFY SELECTED BLOCK
  // =================================================

  async verifyBlock(): Promise<void> {

    if (this.selectedIndex === null) {
      return;
    }

    const activity =
      this.activities[this.selectedIndex];

    if (!activity) {
      return;
    }

    const block =
      this.getBlockForActivity(
        activity.id
      );

    if (!block) {
      this.verificationStatus.set('tampered');
      return;
    }

    try {

      this.verificationStatus.set('checking');

      const expectedPreviousHash =
        this.selectedIndex === 0
          ? 'GENESIS'
          : this.blocks[this.selectedIndex - 1].hash;

      const expectedBlock =
        await this.blockchainService.createBlock(
          activity,
          expectedPreviousHash
        );

      const isValid =
        block.activityId === activity.id &&
        block.previousHash === expectedPreviousHash &&
        block.hash === expectedBlock.hash;

      this.verificationStatus.set(
        isValid
          ? 'valid'
          : 'tampered'
      );

    } catch (error) {

      console.error(
        'BLOCK VERIFICATION FAILED:',
        error
      );

      this.verificationStatus.set('tampered');
    }
  }

  // =================================================
  // VERIFY ENTIRE CHAIN
  // =================================================

  async verifyChain(): Promise<void> {

    if (this.blocks.length === 0) {
      return;
    }

    try {

      this.chainVerificationStatus.set(
        'checking'
      );

      const chainIsValid =
        await this.blockchainService.validateChain(
          this.activities,
          this.blocks
        );

      this.chainVerificationStatus.set(
        chainIsValid
          ? 'valid'
          : 'tampered'
      );

    } catch (error) {

      console.error(
        'CHAIN VERIFICATION FAILED:',
        error
      );

      this.chainVerificationStatus.set(
        'tampered'
      );
    }
  }
}
