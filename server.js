const express = require('express');
const axios = require('axios');
const app = express();

app.use(express.json());

// Temporary RAM to hold messages for 5 seconds
const messageBuffer = {}; 

// Health check endpoint so Render knows the server is alive
app.get('/', (req, res) => {
    res.send('🛡️ NodeShield Engine is live.');
});

app.post('/api/shield/:userId', async (req, res) => {
    const incomingData = req.body;
    
    // Hardcoded for testing. We will connect Supabase later!
    const targetMakeUrl = "https://hook.eu1.make.com/YOUR_TEST_WEBHOOK"; 

    // 1. Drop useless "Read" or "Delivered" receipts
    if (incomingData.entry?.[0]?.changes?.[0]?.value?.statuses) {
        console.log("🛑 Junk Status Receipt Dropped.");
        return res.status(200).send("Status dropped."); 
    }

    // 2. Extract text message and sender's phone number
    const message = incomingData.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!message || message.type !== 'text') {
        return res.status(200).send("Not a text message.");
    }

    const senderPhone = message.from;
    const textBody = message.text.body;

    // 3. The 5-Second Debounce Buffer
    if (!messageBuffer[senderPhone]) {
        messageBuffer[senderPhone] = [textBody];

        setTimeout(async () => {
            const combinedText = messageBuffer[senderPhone].join(" ... ");
            console.log(`✅ Forwarding payload: "${combinedText}"`);

            try {
                await axios.post(targetMakeUrl, {
                    sender: senderPhone,
                    combined_message: combinedText,
                    nodeshield_filtered: true
                });
            } catch (error) {
                console.error("Failed to send to Make.com");
            }

            delete messageBuffer[senderPhone];
        }, 5000); 

        return res.status(200).send("Message buffered.");
    } else {
        console.log("⏳ Catching rapid-fire message...");
        messageBuffer[senderPhone].push(textBody);
        return res.status(200).send("Added to buffer.");
    }
});

// Render gives us a dynamic port, so we use process.env.PORT
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🛡️ Server running on port ${PORT}`));
