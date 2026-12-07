import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    nombre: {
      type: String,
      required: [true, 'El nombre de la categoría es obligatorio'],
      unique: true,
      trim: true,
    },
    descripcion: {
      type: String,
      required: [true, 'La descripción del alcance es obligatoria'],
      trim: true,
    },
    tarifa_base_referencia: {
      type: Number,
      required: [true, 'La tarifa base de referencia es obligatoria'],
      min: [0, 'La tarifa base no puede ser negativa'],
      default: 50000,
    },
    icono: {
      type: String,
      trim: true,
      default: 'wrench',
    },
    activo: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'services',
  }
);

serviceSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

export const Service = mongoose.model('Service', serviceSchema);
