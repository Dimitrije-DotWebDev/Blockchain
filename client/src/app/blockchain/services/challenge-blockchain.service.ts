import { Injectable } from '@angular/core';
import {
  AbiCoder,
  Contract,
  ZeroAddress,
  ZeroHash,
  getAddress,
  isAddress,
  keccak256,
  toUtf8Bytes
} from 'ethers';

import { Activity } from '../../shared/models/activity.model';
import { Challenge } from '../../shared/models/challenge.model';
import { ACTIVITY_CHALLENGE_ABI, CHALLENGE_FACTORY_ABI } from '../config/challenge-contract.abi';
import { BLOCKCHAIN_CONFIG } from '../config/blockchain.config';
import { ActivityProof, ChallengeBlockchainState } from '../models/challenge-blockchain.model';
import { ActivityOnChainRecord } from '../models/blockchain-block.model';
import { WalletService } from './wallet.service';
import { AuthService } from '../../core/auth/auth.service';

@Injectable({
  providedIn: 'root'
})
export class ChallengeBlockchainService {

  private readonly abiCoder = AbiCoder.defaultAbiCoder();

  constructor(
    private walletService: WalletService,
    private authService: AuthService
  ) {}

  isConfigured(): boolean {

    return (
      isAddress(BLOCKCHAIN_CONFIG.factoryAddress) &&
      getAddress(BLOCKCHAIN_CONFIG.factoryAddress) !== ZeroAddress
    );
  }

  async getChallengeContractAddress(
    challengeId: string
  ): Promise<string | null> {

    if (!this.isConfigured()) {
      return null;
    }

    const provider =
      await this.walletService.getProvider();

    const factory = new Contract(
      BLOCKCHAIN_CONFIG.factoryAddress,
      CHALLENGE_FACTORY_ABI,
      provider
    );

    const address = await factory[
      'challengeContracts'
    ](this.toExternalId(challengeId));

    return address === ZeroAddress
      ? null
      : getAddress(address);
  }

  async createChallengeContract(
    challenge: Challenge
  ): Promise<string> {

    this.ensureConfigured();
    await this.connectToSepolia();

    const existing =
      await this.getChallengeContractAddress(
        challenge.id
      );

    if (existing) {
      return existing;
    }

    const signer =
      await this.walletService.getSigner();

    const factory = new Contract(
      BLOCKCHAIN_CONFIG.factoryAddress,
      CHALLENGE_FACTORY_ABI,
      signer
    );

    const transaction = await factory[
      'createChallenge'
    ](
      this.toExternalId(challenge.id),
      this.getChallengeType(challenge),
      this.toSeconds(challenge.startDate),
      this.toSeconds(challenge.endDate)
    );

    await transaction.wait();

    const address =
      await this.getChallengeContractAddress(
        challenge.id
      );

    if (!address) {
      throw new Error(
        'Challenge contract was not created.'
      );
    }

    return address;
  }

  async joinChallenge(
    challenge: Challenge
  ): Promise<void> {

    this.ensureActive(challenge);
    await this.connectToSepolia();

    const address =
      await this.requireChallengeAddress(
        challenge.id
      );

    const signer =
      await this.walletService.getSigner();

    const contract = new Contract(
      address,
      ACTIVITY_CHALLENGE_ABI,
      signer
    );

    const walletAddress =
      await signer.getAddress();

    const joined = await contract[
      'participants'
    ](walletAddress);

    if (joined) {
      return;
    }

    const transaction =
      await contract['joinChallenge']();

    await transaction.wait();
  }

  async joinAndSynchronizeActivities(
    challenge: Challenge,
    activities: Activity[]
  ): Promise<number> {

    this.ensureActive(challenge);
    await this.connectToSepolia();

    const address =
      await this.requireChallengeAddress(
        challenge.id
      );

    const signer =
      await this.walletService.getSigner();

    const walletAddress =
      await signer.getAddress();

    const contract = new Contract(
      address,
      ACTIVITY_CHALLENGE_ABI,
      signer
    );

    const joined = await contract[
      'participants'
    ](walletAddress);

    if (joined) {
      return this.synchronizeActivities(
        challenge,
        activities
      );
    }

    const eligible =
      this.getEligibleActivities(
        challenge,
        activities
      );

    if (eligible.length === 0) {

      const transaction =
        await contract['joinChallenge']();

      await transaction.wait();

      return 0;
    }

    const firstBatch = eligible
      .slice(0, 25)
      .map(activity =>
        this.createActivityProof(activity)
      );

    const joinTransaction = await contract[
      'joinAndSubmitActivities'
    ](firstBatch);

    await joinTransaction.wait();

    for (let index = 25; index < eligible.length; index += 25) {

      const batch = eligible
        .slice(index, index + 25)
        .map(activity =>
          this.createActivityProof(activity)
        );

      const transaction = await contract[
        'submitActivities'
      ](batch);

      await transaction.wait();
    }

    return eligible.length;
  }

  async synchronizeActivities(
    challenge: Challenge,
    activities: Activity[]
  ): Promise<number> {

    this.ensureActive(challenge);
    await this.connectToSepolia();

    const address =
      await this.requireChallengeAddress(
        challenge.id
      );

    const signer =
      await this.walletService.getSigner();

    const walletAddress =
      await signer.getAddress();

    const contract = new Contract(
      address,
      ACTIVITY_CHALLENGE_ABI,
      signer
    );

    const joined = await contract[
      'participants'
    ](walletAddress);

    if (!joined) {
      throw new Error(
        'Wallet is not registered for this challenge.'
      );
    }

    const eligible =
      this.getEligibleActivities(
        challenge,
        activities
      );

    const missing: Activity[] = [];

    for (const activity of eligible) {

      const recordHash = await contract[
        'activityRecordHash'
      ](
        walletAddress,
        this.toActivityId(activity.id)
      );

      if (recordHash === ZeroHash) {
        missing.push(activity);
      }
    }

    for (let index = 0; index < missing.length; index += 25) {

      const batch = missing.slice(
        index,
        index + 25
      );

      const proofs = batch.map(activity =>
        this.createActivityProof(activity)
      );

      const transaction = await contract[
        'submitActivities'
      ](proofs);

      await transaction.wait();
    }

    return missing.length;
  }

  async submitActivity(
    challenge: Challenge,
    activity: Activity
  ): Promise<ActivityOnChainRecord | null> {

    this.ensureActive(challenge);

    if (
      this.getEligibleActivities(
        challenge,
        [activity]
      ).length === 0
    ) {
      return null;
    }

    await this.connectToSepolia();

    const contractAddress =
      await this.requireChallengeAddress(
        challenge.id
      );

    const signer =
      await this.walletService.getSigner();

    const walletAddress =
      await signer.getAddress();

    const contract = new Contract(
      contractAddress,
      ACTIVITY_CHALLENGE_ABI,
      signer
    );

    const activityId =
      this.toActivityId(activity.id);

    const existingRecord = await contract[
      'activityRecordHash'
    ](walletAddress, activityId);

    if (existingRecord !== ZeroHash) {
      return null;
    }

    const joined = await contract[
      'participants'
    ](walletAddress);

    const proof =
      this.createActivityProof(activity);

    const transaction = joined
      ? await contract['submitActivities']([proof])
      : await contract['joinAndSubmitActivities']([proof]);

    await transaction.wait();

    return {
      challengeId: challenge.id,
      contractAddress,
      walletAddress,
      transactionHash: transaction.hash
    };
  }

  async verifyActivityRecord(
    activity: Activity,
    record: ActivityOnChainRecord
  ): Promise<boolean> {

    try {
      const provider =
        await this.walletService.getProvider();

      const contract = new Contract(
        record.contractAddress,
        ACTIVITY_CHALLENGE_ABI,
        provider
      );

      const proof =
        this.createActivityProof(activity);

      const storedRecordHash = await contract[
        'activityRecordHash'
      ](
        record.walletAddress,
        proof.activityId
      );

      if (storedRecordHash === ZeroHash) {
        return false;
      }

      const expectedRecordHash = keccak256(
        this.abiCoder.encode(
          [
            'address',
            'address',
            'bytes32',
            'bytes32',
            'uint64',
            'uint32',
            'uint8',
            'uint8'
          ],
          [
            record.contractAddress,
            record.walletAddress,
            proof.activityId,
            proof.contentHash,
            proof.occurredAt,
            proof.duration,
            proof.activityType,
            proof.intensity
          ]
        )
      );

      return (
        storedRecordHash.toLowerCase() ===
        expectedRecordHash.toLowerCase()
      );

    } catch (error) {
      console.error(
        'ACTIVITY RECORD VERIFICATION FAILED:',
        error
      );

      return false;
    }
  }

  async verifyActivityInChallenge(
    challenge: Challenge,
    activity: Activity
  ): Promise<boolean> {

    try {
      const walletAddress =
        this.authService.getCurrentUser()
          ?.wallet_address;

      if (!walletAddress) {
        return false;
      }

      const contractAddress =
        await this.getChallengeContractAddress(
          challenge.id
        );

      if (!contractAddress) {
        return false;
      }

      return this.verifyActivityRecord(
        activity,
        {
          challengeId: challenge.id,
          contractAddress,
          walletAddress: getAddress(walletAddress),
          transactionHash: ''
        }
      );
    } catch (error) {
      console.error(
        `FAILED TO VERIFY ACTIVITY IN CHALLENGE ${challenge.id}:`,
        error
      );

      return false;
    }
  }

  async getState(
    challenge: Challenge,
    activities: Activity[]
  ): Promise<ChallengeBlockchainState> {

    const active =
      this.isChallengeActive(challenge);

    const eligible =
      this.getEligibleActivities(
        challenge,
        activities
      );

    if (!this.isConfigured()) {
      return {
        configured: false,
        contractAddress: null,
        walletAddress: null,
        walletJoined: false,
        active,
        submittedActivities: 0,
        eligibleActivities: eligible.length
      };
    }

    const contractAddress =
      await this.getChallengeContractAddress(
        challenge.id
      );

    const walletAddress =
      await this.walletService.getAddress();

    if (!contractAddress || !walletAddress) {
      return {
        configured: true,
        contractAddress,
        walletAddress,
        walletJoined: false,
        active,
        submittedActivities: 0,
        eligibleActivities: eligible.length
      };
    }

    const provider =
      await this.walletService.getProvider();

    const contract = new Contract(
      contractAddress,
      ACTIVITY_CHALLENGE_ABI,
      provider
    );

    const walletJoined = await contract[
      'participants'
    ](walletAddress);

    let submittedActivities = 0;

    for (const activity of eligible) {

      const recordHash = await contract[
        'activityRecordHash'
      ](
        walletAddress,
        this.toActivityId(activity.id)
      );

      if (recordHash !== ZeroHash) {
        submittedActivities++;
      }
    }

    return {
      configured: true,
      contractAddress,
      walletAddress,
      walletJoined,
      active,
      submittedActivities,
      eligibleActivities: eligible.length
    };
  }

  getEligibleActivities(
    challenge: Challenge,
    activities: Activity[]
  ): Activity[] {

    const start =
      new Date(challenge.startDate).getTime();

    const end =
      new Date(challenge.endDate).getTime();

    return activities.filter(activity => {

      const occurredAt =
        new Date(activity.timestamp).getTime();

      const typeMatches =
        challenge.type === 'mixed' ||
        challenge.type === activity.type;

      return (
        occurredAt >= start &&
        occurredAt <= end &&
        typeMatches
      );
    });
  }

  private createActivityProof(
    activity: Activity
  ): ActivityProof {

    const occurredAt =
      this.toSeconds(activity.timestamp);

    const activityType =
      activity.type === 'study'
        ? 0
        : 1;

    const intensity =
      activity.type === 'training'
        ? activity.intensity ?? 1
        : 0;

    const contentHash = keccak256(
      this.abiCoder.encode(
        [
          'string',
          'string',
          'string',
          'string',
          'uint64',
          'uint32',
          'uint8'
        ],
        [
          activity.id,
          activity.userId,
          activity.type,
          activity.description,
          occurredAt,
          activity.duration,
          intensity
        ]
      )
    );

    return {
      activityId: this.toActivityId(activity.id),
      contentHash,
      occurredAt,
      duration: activity.duration,
      activityType,
      intensity
    };
  }

  private async connectToSepolia(): Promise<void> {

    const walletAddress =
      await this.walletService.connect();

    await this.walletService.ensureSepolia();

    const user =
      this.authService.getCurrentUser();

    if (
      !user?.wallet_verified ||
      !user.wallet_address
    ) {
      throw new Error(
        'Verify your wallet in the profile first.'
      );
    }

    if (
      getAddress(user.wallet_address) !==
      getAddress(walletAddress)
    ) {
      throw new Error(
        'Connected MetaMask wallet does not match the verified profile wallet.'
      );
    }
  }

  private async requireChallengeAddress(
    challengeId: string
  ): Promise<string> {

    const address =
      await this.getChallengeContractAddress(
        challengeId
      );

    if (!address) {
      throw new Error(
        'Challenge contract does not exist.'
      );
    }

    return address;
  }

  private ensureConfigured(): void {

    if (!this.isConfigured()) {
      throw new Error(
        'Factory contract address is not configured.'
      );
    }
  }

  private ensureActive(
    challenge: Challenge
  ): void {

    if (!this.isChallengeActive(challenge)) {
      throw new Error(
        'Blockchain actions are allowed only while the challenge is active.'
      );
    }
  }

  private isChallengeActive(
    challenge: Challenge
  ): boolean {

    const now = Date.now();

    return (
      now >= new Date(challenge.startDate).getTime() &&
      now <= new Date(challenge.endDate).getTime()
    );
  }

  private getChallengeType(
    challenge: Challenge
  ): number {

    switch (challenge.type) {
      case 'study':
        return 0;
      case 'training':
        return 1;
      case 'mixed':
        return 2;
    }
  }

  private toExternalId(id: string): string {
    return keccak256(toUtf8Bytes(id.toLowerCase()));
  }

  private toActivityId(id: string): string {
    return keccak256(toUtf8Bytes(id.toLowerCase()));
  }

  private toSeconds(value: string): number {
    return Math.floor(new Date(value).getTime() / 1000);
  }
}
