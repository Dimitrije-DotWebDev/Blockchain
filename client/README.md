# Activity Tracker

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 21.2.8.

## Deploying the contracts to Sepolia

The application uses one `ChallengeFactory` deployment. The Angular application
then calls that factory to create an `ActivityChallenge` clone for every challenge.

1. Copy `.env.example` to `.env`.
2. Set `SEPOLIA_RPC_URL` to a Sepolia endpoint from an RPC provider.
3. Set `SEPOLIA_PRIVATE_KEY` to the private key of a dedicated deployment wallet.
   The wallet must have enough SepoliaETH to pay for gas. Never commit `.env`.
4. Compile and deploy:

   ```bash
   npm run contracts:compile
   npm run contracts:deploy:sepolia
   ```

5. Copy the printed `ChallengeFactory address` into
   `src/app/blockchain/config/blockchain.config.ts` as `factoryAddress`.
6. Restart the Angular development server.

The deploy script refuses to proceed unless the connected chain ID is Sepolia
(`11155111`) and prints the transaction hash, factory address, implementation
address, and Sepolia Etherscan link.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
