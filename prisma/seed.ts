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
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
