// Unit tests for the loan recommendation engine. Pure function, no DB —
// every branch (farmer category x scheme selection x eligibility) is covered
// here since this drives what a farmer is told they can borrow.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getLoanRecommendation } from '../src/services/loan.service.js';

const base = { landArea: 1, annualIncome: 200000, loanAmount: 100000, purpose: 'Crop Loan' };

test('land area <= 2 ha is a Small Farmer', () => {
  assert.equal(getLoanRecommendation({ ...base, landArea: 2 }).category, 'Small Farmer');
});

test('land area between 2 and 10 ha is a Medium Farmer', () => {
  assert.equal(getLoanRecommendation({ ...base, landArea: 2.5 }).category, 'Medium Farmer');
  assert.equal(getLoanRecommendation({ ...base, landArea: 10 }).category, 'Medium Farmer');
});

test('land area above 10 ha is a Large Farmer', () => {
  assert.equal(getLoanRecommendation({ ...base, landArea: 10.5 }).category, 'Large Farmer');
});

test('small farmer borrowing up to 3L gets a Kisan Credit Card', () => {
  const r = getLoanRecommendation({ ...base, landArea: 1.5, loanAmount: 300000 });
  assert.equal(r.scheme, 'Kisan Credit Card (KCC)');
  assert.equal(r.interest, '7%');
  assert.equal(r.repayment, '5 Years');
  assert.equal(r.maxLoan, 300000);
  assert.equal(r.eligible, true);
});

test('small farmer borrowing above 3L up to 10L gets an Agriculture Term Loan', () => {
  const r = getLoanRecommendation({ ...base, landArea: 1, loanAmount: 900000 });
  assert.equal(r.scheme, 'Agriculture Term Loan');
  assert.equal(r.maxLoan, 1000000);
  assert.equal(r.eligible, true);
});

test('small farmer borrowing above 10L is routed to NABARD', () => {
  const r = getLoanRecommendation({ ...base, landArea: 1, loanAmount: 1500000 });
  assert.equal(r.scheme, 'NABARD Agriculture Loan');
  assert.equal(r.maxLoan, 2000000);
  assert.match(r.link, /nabard\.org/);
});

test('small farmer above the NABARD ceiling is not eligible', () => {
  const r = getLoanRecommendation({ ...base, landArea: 1, loanAmount: 2500000 });
  assert.equal(r.eligible, false);
  assert.equal(r.maxLoan, 2000000);
});

test('medium farmer purpose selects the matching scheme', () => {
  const tractor = getLoanRecommendation({ ...base, landArea: 5, loanAmount: 800000, purpose: 'Tractor Loan' });
  assert.equal(tractor.scheme, 'Tractor Loan');
  assert.equal(tractor.maxLoan, 1500000);

  const dairy = getLoanRecommendation({ ...base, landArea: 5, loanAmount: 800000, purpose: 'Dairy Loan' });
  assert.equal(dairy.scheme, 'Dairy Development Loan');
  assert.equal(dairy.interest, '8%');
  assert.equal(dairy.maxLoan, 1000000);

  const other = getLoanRecommendation({ ...base, landArea: 5, loanAmount: 800000, purpose: 'Crop Loan' });
  assert.equal(other.scheme, 'Agriculture Term Loan');
  assert.equal(other.maxLoan, 1500000);
});

test('large farmer equipment purpose gets Farm Mechanization, otherwise Commercial', () => {
  const equipment = getLoanRecommendation({ ...base, landArea: 25, loanAmount: 3000000, purpose: 'Equipment Loan' });
  assert.equal(equipment.scheme, 'Farm Mechanization Loan');
  assert.equal(equipment.maxLoan, 5000000);

  const commercial = getLoanRecommendation({ ...base, landArea: 25, loanAmount: 3000000, purpose: 'Crop Loan' });
  assert.equal(commercial.scheme, 'Commercial Agriculture Loan');
  assert.equal(commercial.interest, '10%');
  assert.equal(commercial.maxLoan, 10000000);
});

test('the response echoes the request and lists required documents', () => {
  const r = getLoanRecommendation({ landArea: 1, annualIncome: 150000, loanAmount: 200000, purpose: 'Crop Loan' });
  assert.equal(r.requestedLoan, 200000);
  assert.equal(r.annualIncome, 150000);
  assert.equal(r.purpose, 'Crop Loan');
  assert.ok(r.documents.includes('Aadhaar Card'));
  assert.ok(r.documents.includes('Land Ownership Record'));
  assert.match(r.reason, /Kisan Credit Card/);
  assert.match(r.reason, /1 hectare/);
});
