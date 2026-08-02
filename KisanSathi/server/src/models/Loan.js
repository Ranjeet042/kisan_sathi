import mongoose from "mongoose";

const LoanSchema = new mongoose.Schema(
{
    user:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User",
        required:false
    },

    landArea:Number,

    annualIncome:Number,

    loanAmount:Number,

    purpose:String,

    category:String,

    scheme:String,

    interest:String,

    repayment:String,

    eligible:Boolean

},
{
    timestamps:true
});

export const Loan=mongoose.model("Loan",LoanSchema);