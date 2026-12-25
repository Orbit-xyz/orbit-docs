'use client';

import dynamic from 'next/dynamic';
import type { FC } from 'react';

// Every page shares one MDX component map. Splitting the tools here means a page
// only downloads the ones it shows. They are still rendered on the server.
export const BillingScheduleSimulator = dynamic(() => import('@/components/billing-schedule-simulator').then((module) => module.BillingScheduleSimulator)) as FC;
export const ContractErrorDecoder = dynamic(() => import('@/components/contract-error-decoder').then((module) => module.ContractErrorDecoder)) as FC;
export const CreateVaultDemo = dynamic(() => import('@/components/create-vault-demo').then((module) => module.CreateVaultDemo)) as FC;
export const EventDecoder = dynamic(() => import('@/components/event-decoder').then((module) => module.EventDecoder)) as FC;
export const IdempotencyDemo = dynamic(() => import('@/components/idempotency-demo').then((module) => module.IdempotencyDemo)) as FC;
export const MerkleProofGenerator = dynamic(() => import('@/components/merkle-proof-generator').then((module) => module.MerkleProofGenerator)) as FC;
export const PaymentLinkBuilder = dynamic(() => import('@/components/payment-link-builder').then((module) => module.PaymentLinkBuilder)) as FC;
export const UnitConverter = dynamic(() => import('@/components/unit-converter').then((module) => module.UnitConverter)) as FC;
export const VaultCostEstimator = dynamic(() => import('@/components/vault-cost-estimator').then((module) => module.VaultCostEstimator)) as FC;
export const VaultInspector = dynamic(() => import('@/components/vault-inspector').then((module) => module.VaultInspector)) as FC;
export const WebhookVerifier = dynamic(() => import('@/components/webhook-verifier').then((module) => module.WebhookVerifier)) as FC;
export const WidgetConfigurator = dynamic(() => import('@/components/widget-configurator').then((module) => module.WidgetConfigurator)) as FC;
