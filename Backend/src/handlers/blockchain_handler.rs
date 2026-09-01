use axum::{
    extract::Path,
    Json,
};

use serde::{Deserialize, Serialize};

#[derive(Debug, Deserialize)]
struct RpcResponse {
    result: Option<EthereumTransaction>,
}

#[derive(Debug, Deserialize)]
struct EthereumTransaction {
    input: String,
}

#[derive(Debug, Serialize)]
pub struct TransactionDataResponse {
    pub data: String,
}

pub async fn get_transaction(
    Path(tx_hash): Path<String>,
) -> Result<Json<TransactionDataResponse>, String> {

    let rpc_url =
        std::env::var("SEPOLIA_RPC_URL")
            .map_err(|_| {
                "SEPOLIA_RPC_URL is not configured"
                    .to_string()
            })?;

    let client =
        reqwest::Client::new();

    let response =
        client
            .post(&rpc_url)
            .json(&serde_json::json!({
                "jsonrpc": "2.0",
                "method": "eth_getTransactionByHash",
                "params": [
                    tx_hash
                ],
                "id": 1
            }))
            .send()
            .await
            .map_err(|error| {
                format!(
                    "Failed to contact Sepolia RPC: {}",
                    error
                )
            })?;

    if !response.status().is_success() {

        return Err(
            format!(
                "Sepolia RPC returned HTTP status {}",
                response.status()
            )
        );
    }

    let rpc_response:
        RpcResponse =
        response
            .json()
            .await
            .map_err(|error| {
                format!(
                    "Failed to parse Sepolia RPC response: {}",
                    error
                )
            })?;

    let transaction =
        rpc_response.result
            .ok_or_else(|| {
                "Transaction not found on Sepolia"
                    .to_string()
            })?;

    Ok(
        Json(
            TransactionDataResponse {
                data: transaction.input
            }
        )
    )
}