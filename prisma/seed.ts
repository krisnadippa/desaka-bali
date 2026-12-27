const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  const email = "desaka@gmail.com";
  const password = "desaka2026"; // Change this later!
  const hashedPassword = await bcrypt.hash(password, 10);

  const admin = await prisma.user.upsert({
    where: { email },
    update: {
      name: "Admin Desaka",
      password: hashedPassword,
      role: "admin",
    },
    create: {
      email,
      name: "Admin Desaka",
      password: hashedPassword,
      role: "admin",
    },
  });

  const superAdminEmail = "superadmin@gmail.com";
  const superAdmin = await prisma.user.upsert({
    where: { email: superAdminEmail },
    update: {
      name: "Super Admin Desaka",
      password: hashedPassword,
      role: "superadmin",
    },
    create: {
      email: superAdminEmail,
      name: "Super Admin Desaka",
      password: hashedPassword,
      role: "superadmin",
    },
  });

  const runnerEmail = "runner@gmail.com";
  const runner = await prisma.user.upsert({
    where: { email: runnerEmail },
    update: {
      name: "Runner Desaka",
      password: hashedPassword,
      role: "runner",
    },
    create: {
      email: runnerEmail,
      name: "Runner Desaka",
      password: hashedPassword,
      role: "runner",
    },
  });

  console.log("Users created/updated:", admin.email, superAdmin.email, runner.email);

  // Seed initial catalog only when each table is empty (safe & idempotent)
  const pkgCount = await prisma.tourPackage.count();
  if (pkgCount === 0) {
    await prisma.tourPackage.createMany({
      data: [
        {
          id: "pkg-001",
          name: "Nusa Penida West & East Full Day",
          location: "Nusa Penida, Bali",
          duration: "1 Hari (07:30 - 17:30)",
          price: 850000,
          priceSharing: 450000,
          discount: 10,
          description:
            "Eksplorasi destinasi ikonik Nusa Penida: Kelingking Beach, Broken Beach, Angel's Billabong, dan Diamond Beach termasuk fast boat PP & transport lokal.",
          facilities: ["Fast Boat PP", "Private Car & Driver", "Tiket Masuk Wisata", "Air Mineral"],
          imageUrl: "/images/nusapenida.jpg",
          status: "Active",
        },
        {
          id: "pkg-002",
          name: "Ubud Culture, Waterfall & Swing",
          location: "Ubud & Gianyar, Bali",
          duration: "10 Jam",
          price: 750000,
          priceSharing: 0,
          discount: 0,
          description:
            "Paket wisata budaya ke Tegalalang Rice Terrace, Monkey Forest, Tirta Empul, dan Air Terjun Tegenungan bersama driver berpengalaman.",
          facilities: ["Private AC Car", "Driver & BBM", "Parkir Wisata", "Air Mineral"],
          imageUrl: "/images/ubud.jpg",
          status: "Active",
        },
        {
          id: "pkg-003",
          name: "Uluwatu Sunset & Kecak Fire Dance",
          location: "Uluwatu, Bali",
          duration: "8 Jam",
          price: 650000,
          priceSharing: 0,
          discount: 5,
          description:
            "Nikmati pantai eksotis Melasti, tebing Pura Uluwatu, pertunjukan Tari Kecak saat matahari terbenam, dan makan malam seafood di Jimbaran.",
          facilities: ["Private AC Car", "Driver & BBM", "Tiket Tari Kecak", "Air Mineral"],
          imageUrl: "/images/uluwatu.jpg",
          status: "Active",
        },
      ],
    });
    console.log("Seeded 3 tour packages.");
  }

  const accCount = await prisma.accommodation.count();
  if (accCount === 0) {
    await prisma.accommodation.createMany({
      data: [
        {
          id: "acc-001",
          name: "Desaka Private Pool Villa Seminyak",
          type: "Villa",
          location: "Seminyak, Bali",
          pricePerNight: 1850000,
          discount: 10,
          facilities: ["Private Pool", "WiFi Kencang", "Dapur Lengkap", "Sarapan Harian", "Parkir Gratis"],
          description:
            "Villa modern 2 kamar tidur dengan kolam renang pribadi, hanya 5 menit ke Pantai Seminyak dan area kuliner.",
          imageUrl: "/images/villa-seminyak.jpg",
          status: "Active",
        },
        {
          id: "acc-002",
          name: "Ubud Serenity Jungle Resort",
          type: "Hotel",
          location: "Ubud, Bali",
          pricePerNight: 1200000,
          discount: 0,
          facilities: ["Infinity Pool", "View Lembah", "Spa & Yoga", "Breakfast Included", "WiFi"],
          description:
            "Akomodasi tenang di tengah alam Ubud dengan pemandangan lembah hijau dan fasilitas kolam renang infinity.",
          imageUrl: "/images/ubud-resort.jpg",
          status: "Active",
        },
        {
          id: "acc-003",
          name: "Canggu Coastal Loft Suites",
          type: "Hotel",
          location: "Canggu, Bali",
          pricePerNight: 950000,
          discount: 0,
          facilities: ["AC", "Smart TV", "Co-working Space", "Dekat Pantai Berawa"],
          description:
            "Suite modern bergaya tropis di pusat Canggu, cocok untuk liburan maupun remote work.",
          imageUrl: "/images/canggu-loft.jpg",
          status: "Active",
        },
      ],
    });
    console.log("Seeded 3 accommodations.");
  }

  const vehCount = await prisma.vehicle.count();
  if (vehCount === 0) {
    await prisma.vehicle.createMany({
      data: [
        {
          id: "veh-001",
          name: "Toyota Innova Reborn",
          type: "Car",
          brand: "Toyota",
          locations: ["Bali"],
          capacity: 7,
          totalUnits: 2,
          pricePerDay: 450000,
          discount: 0,
          driverIncluded: false,
          description:
            "MPV nyaman dan bertenaga untuk perjalanan keluarga atau bisnis di Bali. Tersedia opsi lepas kunci maupun dengan driver.",
          facilities: ["AC Double Blower", "Audio Bluetooth", "Transmisi Matic", "Asuransi Dasar"],
          priceSettings: JSON.stringify({
            plateNumbers: ["DK 1011 PB", "DK 1012 PB"],
            monthlyPrice: 9500000,
            withDriverPrice: 700000,
            selfDrivePrice: 450000,
            availableModes: ["self_drive", "with_driver"],
          }),
          imageUrl: "/images/innova-reborn.jpg",
          status: "Active",
        },
        {
          id: "veh-002",
          name: "Toyota Hiace Commuter",
          type: "Car",
          brand: "Toyota",
          locations: ["Bali"],
          capacity: 14,
          totalUnits: 1,
          pricePerDay: 1100000,
          discount: 0,
          driverIncluded: true,
          description:
            "Minibus berkapasitas besar untuk rombongan wisata atau acara keluarga dengan kabin luas dan AC dingin.",
          facilities: ["14 Kursi Nyaman", "AC Merata", "Bagasi Luas", "Driver Berpengalaman"],
          priceSettings: JSON.stringify({
            plateNumbers: ["DK 2022 AB"],
            monthlyPrice: 22000000,
            withDriverPrice: 1100000,
            selfDrivePrice: 900000,
            availableModes: ["with_driver", "self_drive"],
          }),
          imageUrl: "/images/hiace.jpg",
          status: "Active",
        },
        {
          id: "veh-003",
          name: "Yamaha NMAX 155 Connected",
          type: "Motorcycle",
          brand: "Yamaha",
          locations: ["Bali"],
          capacity: 2,
          totalUnits: 2,
          pricePerDay: 150000,
          discount: 0,
          driverIncluded: false,
          description:
            "Skuter matik premium yang lincah dan irit untuk menjelajahi jalanan Bali tanpa macet.",
          facilities: ["2 Helm SNI", "Jas Hujan", "Phone Holder", "Bagasi Luas"],
          priceSettings: JSON.stringify({
            plateNumbers: ["DK 3033 XY", "DK 3034 XY"],
            monthlyPrice: 2800000,
            selfDrivePrice: 150000,
            availableModes: ["self_drive"],
          }),
          imageUrl: "/images/nmax.jpg",
          status: "Active",
        },
      ],
    });
    console.log("Seeded 3 vehicles.");
  }

  const galCount = await prisma.galleryItem.count();
  if (galCount === 0) {
    await prisma.galleryItem.createMany({
      data: [
        {
          id: "gal-001",
          title: "Sunset di Kelingking Cliff",
          location: "Nusa Penida, Bali",
          imageUrl: "/images/nusapenida.jpg",
          status: "Active",
        },
        {
          id: "gal-002",
          title: "Morning Walk Tegalalang",
          location: "Ubud, Bali",
          imageUrl: "/images/ubud.jpg",
          status: "Active",
        },
        {
          id: "gal-003",
          title: "Armada Siap Antar Bandara",
          location: "Ngurah Rai, Bali",
          imageUrl: "/images/innova-reborn.jpg",
          status: "Active",
        },
      ],
    });
    console.log("Seeded 3 gallery items.");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
