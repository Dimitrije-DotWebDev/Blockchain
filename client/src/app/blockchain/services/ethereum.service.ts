import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  BrowserProvider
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

    const signer =
      await this.provider.getSigner();

    return await signer.getAddress();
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
