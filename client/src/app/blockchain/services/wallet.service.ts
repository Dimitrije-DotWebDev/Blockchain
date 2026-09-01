import { Injectable, signal } from '@angular/core';
import { BrowserProvider } from 'ethers';
import { BLOCKCHAIN_CONFIG } from '../config/blockchain.config';

@Injectable({
  providedIn: 'root'
})
export class WalletService {

  private provider: BrowserProvider | null = null;

  readonly address = signal<string | null>(null);

  readonly connected = signal(false);

  async connect(): Promise<string> {

    if (!window.ethereum) {
      throw new Error(
        'MetaMask is not installed.'
      );
    }

    this.provider =
      new BrowserProvider(window.ethereum);

    await this.provider.send(
      'eth_requestAccounts',
      []
    );

    const signer =
      await this.provider.getSigner();

    const address =
      await signer.getAddress();

    this.address.set(address);

    this.connected.set(true);

    return address;
  }

  async getProvider(): Promise<BrowserProvider> {

    if (!this.provider) {

      if (!window.ethereum) {
        throw new Error(
          'MetaMask is not installed.'
        );
      }

      this.provider =
        new BrowserProvider(window.ethereum);
    }

    return this.provider;
  }

  async getSigner() {

    const provider =
      await this.getProvider();

    return provider.getSigner();
  }

  async getAddress(): Promise<string | null> {

    const provider =
      await this.getProvider();

    const accounts =
      await provider.send(
        'eth_accounts',
        []
      );

    if (!accounts.length) {
      return null;
    }

    const address = accounts[0];

    this.address.set(address);
    this.connected.set(true);

    return address;
  }
  async getChainId(): Promise<number> {

    const provider =
        await this.getProvider();

    const network =
        await provider.getNetwork();

    return Number(network.chainId);
  }
  async isSepolia(): Promise<boolean> {

    const chainId =
        await this.getChainId();

    return chainId === BLOCKCHAIN_CONFIG.chainId;
 }
 async switchToSepolia(): Promise<void> {

    if (!window.ethereum) {
        throw new Error(
        'MetaMask is not installed.'
        );
    }

    await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [
        {
            chainId: '0xaa36a7'
        }
        ]
    });
  }

  async ensureSepolia(): Promise<void> {

    const isSepolia =
        await this.isSepolia();

    if (isSepolia) {
        return;
    }

    await this.switchToSepolia();
 }

} 