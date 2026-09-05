import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';

import { ActivityService } from '../../core/activity/activity.service';
import { BlockchainService } from '../../blockchain/services/blockchain.service';
import { ChainComponent } from '../../shared/components/chain/chain.component';

import { Activity } from '../../shared/models/activity.model';
import { BlockchainBlock } from '../../blockchain/models/blockchain-block.model';

@Component({
  selector: 'app-history',
  standalone: true,
  imports: [
    CommonModule,
    ChainComponent
  ],
  templateUrl: './history.component.html',
  styleUrl: './history.component.scss'
})
export class HistoryComponent implements OnInit {

  activities: Activity[] = [];

  blocks: BlockchainBlock[] = [];

  brokenIndex = -1;

  loading = true;

  constructor(
    private activityService: ActivityService,
    private blockchainService: BlockchainService,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit(): Promise<void> {

    try {

      // =============================================
      // LOAD ACTIVITIES FROM BACKEND
      // =============================================

      await this.activityService
        .loadActivities()
        .toPromise();

      this.blockchainService.reloadChain();

      this.activities =
        this.activityService.getAll();

      console.log(
        'HISTORY ACTIVITIES:',
        this.activities
      );


      // =============================================
      // BUILD LOCAL BLOCKCHAIN
      // =============================================

      this.blocks =
        await this.blockchainService.buildChain(
          this.activities
        );

      console.log(
        'HISTORY BLOCKS:',
        this.blocks
      );


      // =============================================
      // VALIDATE LOCAL CHAIN
      // =============================================

      this.brokenIndex =
        await this.blockchainService.findBrokenBlockIndex(
          this.activities,
          this.blocks
        );

      console.log(
        'BROKEN BLOCK INDEX:',
        this.brokenIndex
      );

    } catch (error) {

      console.error(
        'FAILED TO LOAD HISTORY:',
        error
      );

    } finally {

      this.loading = false;

      // =============================================
      // FORCE VIEW UPDATE
      // =============================================

      this.cdr.detectChanges();
    }
  }
}
