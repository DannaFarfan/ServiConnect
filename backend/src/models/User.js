import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    nombre: {
      type: String,
      required: [true, 'El nombre completo es obligatorio'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'El correo electrónico es obligatorio'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'La contraseña es obligatoria'],
      minlength: [6, 'La contraseña debe tener al menos 6 caracteres'],
      select: false,
    },
    telefono: {
      type: String,
      trim: true,
      default: '',
    },
    direccion: {
      type: String,
      trim: true,
      default: '',
    },
    municipio: {
      type: String,
      trim: true,
      default: '',
    },
    rol: {
      type: String,
      enum: ['cliente', 'tecnico', 'admin'],
      default: 'cliente',
    },
    especialidad: {
      type: String,
      trim: true,
      default: null,
    },
    experiencia: {
      type: String,
      trim: true,
      default: null,
    },
    descripcion: {
      type: String,
      trim: true,
      default: null,
    },
    zonas_cobertura: {
      type: [String],
      default: [],
    },
    tarifa_base: {
      type: Number,
      min: [0, 'La tarifa base no puede ser negativa'],
      default: null,
    },
    disponible: {
      type: Boolean,
      default: false,
    },
    aprobado: {
      type: Boolean,
      default: true,
    },
    estado_aprobacion: {
      type: String,
      enum: ['Pendiente', 'Aprobado', 'Rechazado'],
      default: 'Aprobado',
    },
    calificacion_promedio: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    total_resenas: {
      type: Number,
      default: 0,
      min: 0,
    },
    consentimiento_privacidad: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'users',
  }
);

// Índice compuesto según SRS 4.1.1 (RF-10, RF-24, RN-09)
userSchema.index({
  rol: 1,
  especialidad: 1,
  zonas_cobertura: 1,
  aprobado: 1,
  disponible: 1,
});

// Cifrado bcrypt con 10 rondas de salt (RNF-03)
userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.compararPassword = function compararPassword(plainPassword) {
  return bcrypt.compare(plainPassword, this.password);
};

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
