const express = require('express');
const cors = require('cors');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
require('dotenv').config();
const stripe = require('stripe')(process.env.PAYMENT_GATEWAY_KEY)

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// ${process.env.DB_USER}

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASSWORD}@cluster0.otnoonz.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {
    await client.connect();
   
const db = client.db("travelDB");
const packagesCollection = db.collection("packages");
const guidesCollection = db.collection("tour-guides");
const storiesCollection = db.collection("stories");
const bookingsCollection = db.collection("bookings");
const guideApplicationsCollection = db.collection("guideApplications");
const touriestUsersCollection = db.collection("tourist-users");
const paymentsCollection = db.collection("payments");
const usersCollection = db.collection('users');


app.get('/stories', async (req, res) => {
  const email = req.query.email;
  if (email) {
    const guideStories = await storiesCollection.find({ postedByEmail: email }).toArray();
    return res.send(guideStories);
  }

  const allStories = await storiesCollection.find().toArray();
  res.send(allStories);
});



// POST METHOD ===USER COLLECTION
    app.post('/users', async (req, res) => {
            const email = req.body.email;
            const userExists = await usersCollection.findOne({ email })
            if (userExists) {
                // update last log in
                return res.status(200).send({ message: 'User already exists', inserted: false });
            }
            const user = req.body;
            const result = await usersCollection.insertOne(user);
            res.send(result);
        })
// For Role
  app.get('/user/role', async (req, res) => {
  const email = req.query.email;
  if (!email) {
    return res.status(400).send({ message: 'Email is required' });
  }

  try {
    const user = await usersCollection.findOne({ email });

    if (!user) {
      return res.status(404).send({ message: 'User not found' });
    }

    res.send(user); // full user with name, photo, role
  } catch (error) {
    console.error('Error getting user role:', error);
    res.status(500).send({ message: 'Server error' });
  }
});

// PAYMENT GRT apis
app.post('/payments', async (req, res) => {
  try {
    const paymentData = req.body;
    // Basic validation
     if (!paymentData?.transactionId || !paymentData?.email) {
       return res.status(400).send({ message: 'Missing required payment fields' });
    }

    // Insert into paymentsCollection
    const result = await paymentsCollection.insertOne({
      ...paymentData,
      
      createdAt: new Date(), // Optional: add timestamp
    });

    res.send({
      success: true,
      message: 'Payment recorded successfully',
      insertedId: result.insertedId,
    });
  } catch (error) {
    console.error('Payment API error:', error);
    res.status(500).send({ success: false, message: 'Internal Server Error' });
  }
});

// Create New packages
// Add a new package
app.post('/packages', async (req, res) => {
  const newPackage = req.body;
  const result = await packagesCollection.insertOne(newPackage);
  res.send(result);
});

// Get all packages
app.get('/packages', async (req, res) => {
  const allPackages = await packagesCollection.find().toArray();
  res.send(allPackages);
});

// Get 3 random packages
app.get('/packages/random', async (req, res) => {
  const packages = await packagesCollection.aggregate([{ $sample: { size: 3 } }]).toArray();
  res.send(packages);
});

// Get package details
app.get('/packages/:id', async (req, res) => {
  const id = req.params.id;
  const packageData = await packagesCollection.findOne({ _id: new ObjectId(id) });
  res.send(packageData);
});


// Get all Tour---guides
app.get('/tour-guides', async (req, res) => {
  const guides = await guidesCollection.find().toArray();
  res.send(guides);
});
//Get 6 random guides
app.get('/tour-guides/random', async (req, res) => {
  const guides = await guidesCollection.aggregate([{ $sample: { size: 6 } }]).toArray();
  res.send(guides);
});

// Get guide profile
app.get('/tour-guides/:id', async (req, res) => {
  const id = req.params.id;
  const guide = await guidesCollection.findOne({ _id: new ObjectId(id) });
  res.send(guide);
});

// Touriest Dashboard
app.post('/tourist-users', async (req, res) => {
  const user = req.body;
  const existingUser = await touriestUsersCollection.findOne({ email: user.email });
  if (existingUser) {
    return res.send({ message: 'User already exists' });
  }
  const result = await touriestUsersCollection.insertOne(user);
  res.send(result);
});
// Get User by Email (READ)
app.get('/tourist-users/:email', async (req, res) => {
  const email = req.params.email;
  const user = await touriestUsersCollection.findOne({ email });
  res.send(user);
});
//  Update User Profile (PATCH)
app.patch('/tourist-users/:email', async (req, res) => {
  const email = req.params.email;
  const { name, photo } = req.body;

  const result = await touriestUsersCollection.updateOne(
    { email },
    {
      $set: {
        name,
        photo
      }
    },
    { upsert: true }
  );

  res.send(result);
});



// Add stories---create
app.post('/stories', async (req, res) => {
  try {
    const story = req.body;
    story.createdAt = new Date();
    const result = await storiesCollection.insertOne(story);
    res.send(result);
  } catch (error) {
    console.error("Failed to add story:", error.message);
    res.status(500).send({ message: "Failed to add story" });
  }
});
// Delete a Story
app.delete('/stories/:id', async (req, res) => {
  const id = req.params.id;
  const result = await storiesCollection.deleteOne({ _id: new ObjectId(id) });
  res.send(result);
});
// Update a story

app.put('/stories/:id', async (req, res) => {
  const id = req.params.id;
  const { title, description, removeImages = [], addImages = [] } = req.body;

  const updateDoc = {
    $set: {
      title,
      description,
    },
  };

  // Add image removals
  if (removeImages.length) {
    updateDoc.$pull = { images: { $in: removeImages } };
  }

  // Add image additions
  if (addImages.length) {
    updateDoc.$push = { images: { $each: addImages } };
  }

  try {
    const result = await storiesCollection.updateOne(
      { _id: new ObjectId(id) },
      updateDoc
    );
    res.send(result);
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Failed to update story' });
  }
});


// Add a new story to story
app.patch('/stories/:id/add-image', async (req, res) => {
  const id = req.params.id;
  const { newImage } = req.body;

  const result = await storiesCollection.updateOne(
    { _id: new ObjectId(id) },
    { $push: { images: newImage } }
  );

  res.send(result);
});

// Remove a Image 
app.patch('/stories/:id/remove-image', async (req, res) => {
  const id = req.params.id;
  const { imageUrl } = req.body;

  const result = await storiesCollection.updateOne(
    { _id: new ObjectId(id) },
    { $pull: { images: imageUrl } }
  );

  res.send(result);
});


// Get 4 random stories
app.get('/stories/random', async (req, res) => {
  const stories = await storiesCollection.aggregate([{ $sample: { size: 4 } }]).toArray();
  res.send(stories);
});

// Get all stories
app.get('/stories', async (req, res) => {
  const allStories = await storiesCollection.find().toArray();
  res.send(allStories);
});

// Story by ID--
app.get('/stories/:id', async (req, res) => {
  const id = req.params.id;
  const story = await storiesCollection.findOne({ _id: new ObjectId(id) });
  res.send(story);
});
// Story by random
app.get('/stories/random', async (req, res) => {
  try {
    const stories = await storiesCollection.aggregate([
      { $sample: { size: 4 } }
    ]).toArray();
    res.send(stories);
  } catch (err) {
    res.status(500).send({ error: "Failed to fetch stories" });
  }
});


// Touriest--- Join as a guide---Create ApIS
app.post('/apply-guide', async (req, res) => {
  const application = req.body;
  application.status = 'pending'; 
  application.createdAt = new Date(); 
  const result = await guideApplicationsCollection.insertOne(application);
  res.send(result);
});
// Join As a Guide ---READ API
app.get('/apply-guide', async (req, res) => {
  try {
    const result = await guideApplicationsCollection.find().sort({ createdAt: -1 }).toArray();
    res.send(result);
  } catch (error) {
    console.error('Error fetching applications:', error);
    res.status(500).send({ message: 'Failed to fetch applications' });
  }
});



// Create new booking (Status: pending)
app.post('/bookings', async (req, res) => {
  const booking = req.body;
  booking.status = 'pending';
  const result = await bookingsCollection.insertOne(booking);
   res.send({ insertedId: result.insertedId });
});

app.get('/bookings', async (req, res) => {
  const touristEmail = req.query.touristEmail; 
  const result = await bookingsCollection
    .find({ touristEmail }) 
    .toArray();
  res.send(result);
});

// Cancel (delete) a booking by ID
app.delete('/bookings/:id', async (req, res) => {
  const id = req.params.id;
  const result = await bookingsCollection.deleteOne({ _id: new ObjectId(id) });
  res.send(result);
});
// Get a single booking by ID
app.get('/bookings/:id', async (req, res) => {
  const id = req.params.id;
  const result = await bookingsCollection.findOne({ _id: new ObjectId(id) });
  res.send(result);
});

// -----Card Apis------------------
// Get Card ApIs
// Update booking after successful payment
app.patch('/bookings/payment/:id', async (req, res) => {
  const id = req.params.id;
  const payment = req.body; 

  const updateDoc = {
    $set: {
      transactionId: payment.transactionId,
      status: 'in review',
      paidAt: new Date(), 
    },
  };
  const result = await bookingsCollection.updateOne(
    { _id: new ObjectId(id) },
    updateDoc
  );

  res.send(result);
});

// Create Payment Intent
app.post('/create-payment-intent', async (req, res) => {
  const {amount} = req.body;
  try {
    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: 'usd',
      payment_method_types: ['card'],
    });
    res.send({
      clientSecret: paymentIntent.client_secret,
    });
  } catch (error) {
    res.status(500).send({ error: error.message });
  }
});

// Get payment history by email
app.get('/payments', async (req, res) => {
  const email = req.query.email;
  if (!email) {
    return res.status(400).send({ message: 'Email is required' });
  }

  const result = await paymentsCollection
    .find({ email })
    .sort({ createdAt: -1 }) // most recent first
    .toArray();
  res.send(result);
});

//  Assigned Tours API
app.get('/assigned-tours', async (req, res) => {
  const guideId = req.query.guideId;
  if (!guideId) return res.status(400).send({ error: 'guideId is required' });

  const result = await bookingsCollection.find({ guideId }).toArray();
  res.send(result);
});


app.patch('/assigned-tours/:id', async (req, res) => {
  const id = req.params.id;
  const { status } = req.body;

  const result = await bookingsCollection.updateOne(
    { _id: new ObjectId(id) },
    { $set: { status } }
  );

  res.send(result);
});


// ADMIN
app.get('/admin-stats', async (req, res) => {
  try {
    const totalTourGuides = await guidesCollection.estimatedDocumentCount();
    const totalPackages = await packagesCollection.estimatedDocumentCount();
    const totalClients = await touriestUsersCollection.estimatedDocumentCount();
    const totalStories = await storiesCollection.estimatedDocumentCount();

    const payments = await paymentsCollection.find().toArray();
    const totalPayment = payments.reduce((sum, p) => sum + (p.amount || 0), 0);

    res.send({
      totalTourGuides,
      totalPackages,
      totalClients,
      totalStories,
      totalPayment,
    });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Error getting admin stats' });
  }
});

// User Role Change as a "tour-guide" PATCH /users/role/:email
app.patch('/users/role/:email', async (req, res) => {
  const email = req.params.email;

  const result = await usersCollection.updateOne(
    { email },
    { $set: { role: 'tour-guide' } }
  );

  if (result.modifiedCount === 0) {
    return res.status(404).send({ message: 'User not found or role not changed' });
  }

  res.send({ message: 'User promoted to tour-guide' });
});


//REMOVE USER GUIDE APPLICATIONS__ DELETE 
app.delete('/apply-guide/:email', async (req, res) => {
  const email = req.params.email;
  const result = await guideApplicationsCollection.deleteOne({ email });

  if (result.deletedCount === 0) {
    return res.status(404).send({ message: 'Application not found' });
  }

  res.send({ message: 'Application deleted successfully' });
});


    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
   
    // await client.close();
  }
}
run().catch(console.dir);



// Test route
app.get('/', (req, res) => {
  res.send('Travel server is Running');
});

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
