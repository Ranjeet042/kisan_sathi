import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

export const sendOTPEmail = async (to, otp) => {
  await transporter.sendMail({
    from: `"KisanSathi" <${process.env.EMAIL_USER}>`,
    to,
    subject: "KisanSathi Password Reset OTP",
    html: `
      <h2>KisanSathi</h2>
      <p>Your password reset OTP is:</p>
      <h1>${otp}</h1>
      <p>This OTP is valid for 10 minutes.</p>
      <p>Do not share this OTP with anyone.</p>
    `,
  });
};

export const sendRegistrationOTPEmail = async (to, otp) => {
  await transporter.sendMail({
    from: `"KisanSathi" <${process.env.EMAIL_USER}>`,
    to,
    subject: "KisanSathi Email Verification",
    html: `
      <h2>KisanSathi Email Verification</h2>
      <p>Your email verification OTP is:</p>
      <h1>${otp}</h1>
      <p>This OTP is valid for 10 minutes.</p>
      <p>Do not share this OTP with anyone.</p>
      <p>If you did not request this verification, please ignore this email.</p>
    `,
  });
};

export const sendSupportTicketEmail = async (ticket) => {
  const adminEmail = process.env.EMAIL_USER;
  const fs = await import('fs');
  const path = await import('path');
  
  // Prepare attachments from image paths
  const attachments = [];
  if (ticket.images && ticket.images.length > 0) {
    for (const imagePath of ticket.images) {
      const fullPath = path.join(process.cwd(), imagePath.replace(/^\//, ''));
      try {
        if (fs.existsSync(fullPath)) {
          attachments.push({
            filename: path.basename(fullPath),
            path: fullPath,
          });
        }
      } catch (err) {
        console.error('Error attaching image:', err);
      }
    }
  }
  
  await transporter.sendMail({
    from: `"KisanSathi Support" <${process.env.EMAIL_USER}>`,
    to: adminEmail,
    subject: `New Support Ticket: ${ticket.subject}`,
    html: `
      <h2>New Support Ticket Received</h2>
      <p><strong>Ticket ID:</strong> ${ticket._id}</p>
      <p><strong>User:</strong> ${ticket.userName}</p>
      <p><strong>Email:</strong> ${ticket.userEmail}</p>
      <p><strong>Phone:</strong> ${ticket.userPhone}</p>
      <p><strong>Subject:</strong> ${ticket.subject}</p>
      <p><strong>Category:</strong> ${ticket.category}</p>
      <p><strong>Priority:</strong> ${ticket.priority}</p>
      <p><strong>Description:</strong></p>
      <p>${ticket.description}</p>
      ${ticket.images && ticket.images.length > 0 ? `
        <p><strong>Images:</strong> ${ticket.images.length} image(s) attached</p>
      ` : ''}
      <p><strong>Created At:</strong> ${ticket.createdAt}</p>
      <p>Please review and respond to this ticket.</p>
    `,
    attachments,
  });
};