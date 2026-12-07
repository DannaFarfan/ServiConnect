import mongoose from 'mongoose';

const estadoHistorialSchema = new mongoose.Schema(
  {
    estado: {
      type: String,
      enum: ['Pendiente', 'Aceptada', 'En Proceso', 'Finalizada', 'Cancelada'],
      required: true,
    },
    fecha: {
      type: Date,
      default: Date.now,
    },
    nota: {
      type: String,
      default: '',
    },
  },
  { _id: false }
);

const requestSchema = new mongoose.Schema(
  {
    cliente_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'El cliente es obligatorio'],
    },
    tecnico_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    servicio_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'El servicio es obligatorio'],
    },
    descripcion_problema: {
      type: String,
      required: [true, 'La descripción del problema es obligatoria'],
      trim: true,
    },
    categoria_ia: {
      type: String,
      default: null,
    },
    categoria_final: {
      type: String,
      required: [true, 'La categoría confirmada es obligatoria'],
      trim: true,
    },
    direccion_servicio: {
      type: String,
      required: [true, 'La dirección del servicio es obligatoria'],
      trim: true,
    },
    municipio_servicio: {
      type: String,
      required: [true, 'El municipio del servicio es obligatorio'],
      trim: true,
    },
    fecha_servicio: {
      type: Date,
      required: [true, 'La fecha y hora deseada es obligatoria'],
    },
    estado: {
      type: String,
      enum: ['Pendiente', 'Aceptada', 'En Proceso', 'Finalizada', 'Cancelada'],
      default: 'Pendiente',
    },
    cargo_cancelacion: {
      type: Number,
      default: null,
      min: 0,
    },
    calificacion: {
      type: Number,
      min: 1,
      max: 5,
      default: null,
    },
    comentario: {
      type: String,
      trim: true,
      default: null,
    },
    rechazada_por: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'User',
      default: [],
    },
    historial_estados: {
      type: [estadoHistorialSchema],
      default: () => [{ estado: 'Pendiente', fecha: new Date(), nota: 'Solicitud creada' }],
    },
  },
  {
    timestamps: true,
    collection: 'requests',
  }
);

// Índices según SRS 4.1.1
requestSchema.index({ estado: 1, servicio_id: 1 });
requestSchema.index({ cliente_id: 1 });
requestSchema.index({ tecnico_id: 1 });

requestSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

export const Request = mongoose.model('Request', requestSchema);
