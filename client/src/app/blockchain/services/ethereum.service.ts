import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  BrowserProvider,
  JsonRpcSigner
} from 'ethers';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../../environments/environment';

interface TransactionDataResponse {
  data: string;
}

@Injectable({
  providedIn: 'root'
})
export class EthereumService {

  private provider?: BrowserProvider;

  private signer?: JsonRpcSigner;

  private readonly anchorAddress =
    '0x8578cc222540886D79E798d72A72145e07Ef3DBf';

  private readonly blockchainUrl =
    `${environment.apiUrl}/blockchain`;

  constructor(
    private http: HttpClient
  ) {}

  // =================================================
  // CONNECT WALLET
  // =================================================

  async connectWallet(): Promise<string> {

    if (!window.ethereum) {

      throw new Error(
        'MetaMask is not installed.'
      );
    }

    this.provider =
      new BrowserProvider(
        window.ethereum
      );

    await this.provider.send(
      'eth_requestAccounts',
      []
    );

    this.signer =
      await this.provider.getSigner();

    return await this.signer.getAddress();
  }

  // =================================================
  // SEND HASH TO SEPOLIA
  // =================================================

  async sendHash(hash: string) {

    console.log(
      '1. sendHash called:',
      hash
    );

    if (!this.signer) {

      console.log(
        '2. No signer - connecting wallet...'
      );

      await this.connectWallet();
    }

    const signer =
      this.signer!;

    const from =
      await signer.getAddress();

    console.log(
      '3. Signer:',
      from
    );

    console.log(
      '4. Sending to anchor:',
      this.anchorAddress
    );

    console.log(
      '5. Data:',
      hash
    );

    const transaction =
      await signer.sendTransaction({
        from,
        to: this.anchorAddress,
        value: 0,
        data: hash
      });

    console.log(
      '6. Transaction created:',
      transaction.hash
    );

    console.log(
      '7. Waiting for confirmation...'
    );

    const receipt =
      await transaction.wait();

    console.log(
      '8. Transaction confirmed:',
      receipt
    );

    return transaction;
  }

  // =================================================
  // GET TRANSACTION DATA FROM BACKEND
  // =================================================

  async getTransactionData(
    transactionHash: string
  ): Promise<string | null> {

    console.log(
      'GETTING SEPOLIA TRANSACTION:',
      transactionHash
    );

    try {

      const response =
        await firstValueFrom(
          this.http.get<TransactionDataResponse>(
            `${this.blockchainUrl}/transaction/${transactionHash}`
          )
        );

      console.log(
        'SEPOLIA TRANSACTION DATA:',
        response.data
      );

      return response.data;

    } catch (error) {

      console.error(
        'FAILED TO READ SEPOLIA TRANSACTION:',
        error
      );

      return null;
    }
  }
}