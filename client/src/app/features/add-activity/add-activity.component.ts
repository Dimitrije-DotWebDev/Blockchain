import { Component, signal } from '@angular/core';
import { ActivityService } from '../../core/activity/activity.service';
import { ActivityType } from '../../shared/models/activity.model';
import { FormsModule } from '@angular/forms';

import { BlockchainService } from '../../blockchain/services/blockchain.service';
import { EthereumService } from '../../blockchain/services/ethereum.service';
@Component({
  selector: 'app-add-activity',
  imports: [FormsModule],
  templateUrl: './add-activity.component.html',
  styleUrl: './add-activity.component.scss'
})
export class AddActivityComponent {

  type: ActivityType = 'study';
  description = '';
  duration = 0;
  intensity?: number;

  successMessage = signal('');
  errorMessage = signal('');

  constructor(
    private activityService: ActivityService,
    private blockchainService: BlockchainService,
    private ethereumService: EthereumService
  ) {}

  onSubmit(): void {

    if (!this.duration || this.duration <= 0) {
      return;
    }

    this.successMessage.set('');
    this.errorMessage.set('');

    this.activityService
      .addActivity(
        this.type,
        this.description,
        this.duration,
        this.type === 'training'
          ? this.intensity
          : undefined
      )
      .subscribe({

        next: async (activity) => {

          try {

            console.log(
              'ACTIVITY CREATED:',
              activity
            );

            const lastBlock =
              this.blockchainService.getLastBlock();

            const previousHash =
              lastBlock?.hash ?? 'GENESIS';

            const block =
              await this.blockchainService.createBlock(
                activity,
                previousHash
              );

            console.log(
              'BLOCK CREATED:',
              block
            );

            const blockchainData =
              '0x' + block.hash;

            console.log(
              'BLOCKCHAIN DATA:',
              blockchainData
            );

            const transaction =
              await this.ethereumService.sendHash(
                blockchainData
              );

            console.log(
              'BLOCKCHAIN TRANSACTION:',
              transaction.hash
            );

            await transaction.wait();

            block.transactionHash =
              transaction.hash;

            this.blockchainService.addBlock(block);

            console.log(
              'BLOCKCHAIN TRANSACTION CONFIRMED:',
              transaction.hash
            );

            console.log(
              'FINAL BLOCK:',
              block
            );

            console.log(
              'BLOCKCHAIN CHAIN:',
              this.blockchainService.getChain()
            );

            this.successMessage.set(
              'Activity successfully added!'
            );

            setTimeout(() => {
              this.successMessage.set('');
            }, 2000);

            this.reset();

          } catch (error) {

            console.error(
              'BLOCKCHAIN TRANSACTION FAILED:',
              error
            );

            this.errorMessage.set(
              'Activity was created, but blockchain confirmation failed.'
            );
          }
        },

        error: (err) => {

          console.error(
            'FAILED TO ADD ACTIVITY:',
            err
          );

          this.errorMessage.set(
            'Failed to add activity. Please try again.'
          );
        }

      });
  }

  private reset(): void {

    this.description = '';
    this.duration = 0;
    this.intensity = undefined;
  }
}