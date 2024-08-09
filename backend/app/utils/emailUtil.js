import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
    service: 'gamil',
    host: 'smtp.gmail.com',
    secure: false, 
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

const sendEmail = async (to, subject, text) => {
    const mailOptions = {
        from: process.env.EMAIL_USER,
        to: to,
        subject: subject,
        text: text
    };
    try {
        await transporter.sendMail(mailOptions);
        console.log("Email sent");
    } catch (error) {
        console.log(error);
    }
}

export default sendEmail;