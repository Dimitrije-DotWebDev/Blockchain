import { Component, signal } from '@angular/core';
import { ActivityService } from '../../core/activity/activity.service';
import { ActivityType } from '../../shared/models/activity.model';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ChallengeService } from '../../core/challenge/challenge.service';
import { ChallengeBlockchainService } from '../../blockchain/services/challenge-blockchain.service';
import { BlockchainService } from '../../blockchain/services/blockchain.service';
import { AuthService } from '../../core/auth/auth.service';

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
  submitting = signal(false);

  constructor(
    private activityService: ActivityService,
    private challengeService: ChallengeService,
    private challengeBlockchainService: ChallengeBlockchainService,
    private blockchainService: BlockchainService,
    private authService: AuthService
  ) {}

  onSubmit(): void {

    if (
      !this.duration ||
      this.duration <= 0 ||
      this.submitting()
    ) {
      return;
    }

    this.successMessage.set('');
    this.errorMessage.set('');
    this.submitting.set(true);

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

          let submittedCount = 0;
          const blockchainFailures: string[] = [];
          const automaticSync =
            this.authService.getCurrentUser()
              ?.auto_sync_activities ?? true;

          try {
            if (automaticSync) {
              await firstValueFrom(
                this.challengeService.loadChallenges()
              );

              const currentUserId =
                this.challengeService.getCurrentUserId();

              const relevantChallenges =
                this.challengeService
                .getAllChallenges()()
                .filter(challenge =>
                  (
                    challenge.isJoined ||
                    challenge.createdBy === currentUserId
                  ) &&
                  this.challengeService
                    .isChallengeActive(challenge) &&
                  this.challengeBlockchainService
                    .getEligibleActivities(
                      challenge,
                      [activity]
                    ).length > 0
                );

              const onChainRecords = [];

              if (
                relevantChallenges.length > 0 &&
                this.challengeBlockchainService.isConfigured()
              ) {
                for (const challenge of relevantChallenges) {
                try {
                  const contractAddress =
                    await this.challengeBlockchainService
                      .getChallengeContractAddress(
                        challenge.id
                      );

                  // A challenge can exist in the application database before
                  // its owner initializes the on-chain contract. That is not a
                  // failed transaction, so leave it for the existing retry UI.
                  if (!contractAddress) {
                    continue;
                  }

                  const record =
                    await this.challengeBlockchainService
                      .submitActivity(
                        challenge,
                        activity
                      );

                  if (record) {
                    onChainRecords.push(record);
                    submittedCount++;
                  }
                } catch (error) {
                  // A provider can occasionally report an error after the
                  // transaction was already mined. Read the contract before
                  // showing a failure to the user.
                  const isRecorded =
                    await this.challengeBlockchainService
                      .verifyActivityInChallenge(
                        challenge,
                        activity
                      );

                  if (isRecorded) {
                    submittedCount++;
                  } else {
                    blockchainFailures.push(
                      `${challenge.title}: ${this.getBlockchainError(error)}`
                    );

                    console.error(
                      `FAILED TO SUBMIT ACTIVITY TO CHALLENGE ${challenge.id}:`,
                      error
                    );
                  }
                }
                }
              }

              const blocks =
              await this.blockchainService.buildChain(
                this.activityService.getAll()
              );

              const activityBlock = blocks.find(
              block => block.activityId === activity.id
            );

              if (activityBlock) {
                this.blockchainService.addBlock({
                ...activityBlock,
                transactionHash:
                  onChainRecords[0]?.transactionHash,
                onChainRecords
                });
              }
            } else {
              const blocks = await this.blockchainService
                .buildChain(this.activityService.getAll());

              const activityBlock = blocks.find(
                block => block.activityId === activity.id
              );

              if (activityBlock) {
                this.blockchainService.addBlock(activityBlock);
              }
            }

          } catch (error) {
            blockchainFailures.push(
              this.getBlockchainError(error)
            );
            console.error(
              'AUTOMATIC BLOCKCHAIN SYNCHRONIZATION FAILED:',
              error
            );
          }

          this.successMessage.set(
            submittedCount > 0
              ? `Activity added and submitted to ${submittedCount} challenge contract${submittedCount === 1 ? '' : 's'}!`
              : automaticSync
                ? 'Activity successfully added!'
                : 'Activity added. It is pending manual challenge synchronization.'
          );

          if (blockchainFailures.length > 0) {
            this.errorMessage.set(
              `Activity was saved. Blockchain synchronization failed for: ${blockchainFailures.join('; ')}. You can retry from the relevant challenge page.`
            );
          }

          setTimeout(() => {
            this.successMessage.set('');
          }, 2000);

          this.reset();
          this.submitting.set(false);
        },

        error: (err) => {

          console.error(
            'FAILED TO ADD ACTIVITY:',
            err
          );

          this.errorMessage.set(
            'Failed to add activity. Please try again.'
          );

          this.submitting.set(false);
        }

      });
  }

  private reset(): void {

    this.description = '';
    this.duration = 0;
    this.intensity = undefined;
  }

  private getBlockchainError(error: unknown): string {

    if (
      typeof error === 'object' &&
      error !== null &&
      'shortMessage' in error &&
      typeof error.shortMessage === 'string'
    ) {
      return error.shortMessage;
    }

    if (error instanceof Error) {
      return error.message;
    }

    return 'Unknown blockchain error';
  }
}
