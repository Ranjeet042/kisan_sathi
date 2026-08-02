export function getLoanRecommendation(data) {
  const {
    landArea,
    annualIncome,
    loanAmount,
    purpose,
  } = data;

  let category = "";
  let scheme = "";
  let interest = "";
  let repayment = "";
  let maxLoan = 0;
  let link = "";

  let documents = [
    "Aadhaar Card",
    "PAN Card",
    "Land Ownership Record",
    "Bank Passbook",
    "Passport Size Photo",
  ];

  // Farmer Category
  if (landArea <= 2) {
    category = "Small Farmer";
  } else if (landArea <= 10) {
    category = "Medium Farmer";
  } else {
    category = "Large Farmer";
  }

  // Recommendation Logic
  if (category === "Small Farmer") {

    if (loanAmount <= 300000) {
      scheme = "Kisan Credit Card (KCC)";
      interest = "7%";
      repayment = "5 Years";
      maxLoan = 300000;
      link = "https://sbi.co.in/web/agri-rural/agriculture-banking/crop-loan/kisan-credit-card";
    }

    else if (loanAmount <= 1000000) {
      scheme = "Agriculture Term Loan";
      interest = "8.5%";
      repayment = "7 Years";
      maxLoan = 1000000;
      link = "https://sbi.co.in/web/agri-rural";
    }

    else {
      scheme = "NABARD Agriculture Loan";
      interest = "9%";
      repayment = "10 Years";
      maxLoan = 2000000;
      link = "https://www.nabard.org";
    }

  }

  else if (category === "Medium Farmer") {

    if (purpose === "Tractor Loan") {
      scheme = "Tractor Loan";
      interest = "9%";
      repayment = "7 Years";
      maxLoan = 1500000;
      link = "https://sbi.co.in/web/agri-rural/agriculture-banking/farm-mechanization-loan/tractor-loan";
    }

    else if (purpose === "Dairy Loan") {
      scheme = "Dairy Development Loan";
      interest = "8%";
      repayment = "6 Years";
      maxLoan = 1000000;
      link = "https://sbi.co.in/web/agri-rural/agriculture-banking/allied-activities";
    }

    else {
      scheme = "Agriculture Term Loan";
      interest = "8%";
      repayment = "7 Years";
      maxLoan = 1500000;
      link = "https://sbi.co.in/web/agri-rural";
    }

  }

  else {

    if (purpose === "Equipment Loan") {
      scheme = "Farm Mechanization Loan";
      interest = "9.5%";
      repayment = "8 Years";
      maxLoan = 5000000;
      link = "https://sbi.co.in/web/agri-rural/agriculture-banking/farm-mechanization-loan";
    }

    else {
      scheme = "Commercial Agriculture Loan";
      interest = "10%";
      repayment = "10 Years";
      maxLoan = 10000000;
      link = "https://www.nabard.org";
    }

  }

  return {
    eligible: loanAmount <= maxLoan,

    category,

    scheme,

    interest,

    repayment,

    maxLoan,

    requestedLoan: loanAmount,

    annualIncome,

    purpose,

    documents,

    link,

    reason: `Based on ${landArea} hectare land and ₹${loanAmount.toLocaleString()} loan requirement, ${scheme} is the most suitable option.`
  };
}